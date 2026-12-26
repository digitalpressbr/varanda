// Som de cada ambiente, música e efeitos. Tudo passa por um volume geral.
let ctx = null, geral = null, atual = null, musica = null; const guardado = {};
export let ligado = localStorage.getItem('apagao.som') !== '0';
export function acordar() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); geral = ctx.createGain(); geral.gain.value = ligado ? 1 : 0; const teto = ctx.createDynamicsCompressor(); teto.threshold.value = -8; teto.ratio.value = 12; teto.attack.value = .003; geral.connect(teto); teto.connect(ctx.destination); }   // o teto impede o trovão de estourar por cima da chuva
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export const tocando = () => !!ctx && ctx.state === 'running';
// o navegador pode segurar o som até o primeiro toque; avisa quando ele começa de fato
export function quandoTocar(f) { if (!ctx) return; if (tocando()) return f(); const v = () => { if (tocando()) { ctx.removeEventListener('statechange', v); f(); } }; ctx.addEventListener('statechange', v); }
export function alternar() { ligado = !ligado; localStorage.setItem('apagao.som', ligado ? '1' : '0'); if (geral) geral.gain.setTargetAtTime(ligado ? 1 : 0, ctx.currentTime, .1); return ligado; }
export function calar(sim) { if (geral) geral.gain.setTargetAtTime(sim || !ligado ? 0 : 1, ctx.currentTime, .08); }
async function pega(nome) {
  if (!guardado[nome]) guardado[nome] = fetch('som/' + nome + '.mp3').then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => { delete guardado[nome]; return null; });
  return guardado[nome];
}
async function toca(nome, vol, repete, tom = 1) {
  const b = await pega(nome); if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!repete; s.playbackRate.value = tom; s.connect(g); g.connect(geral);
  if (repete) { g.gain.value = 0; g.gain.setTargetAtTime(vol, ctx.currentTime, .6); } else g.gain.value = vol;
  s.start(); return { s, g };
}
const solta = x => { if (!x) return; x.g.gain.setTargetAtTime(0, ctx.currentTime, .4); x.s.stop(ctx.currentTime + 2.5); };
let pedido = 0;
export async function ambiente(nome) {
  if (!ctx || (atual && atual.nome === nome)) return;
  const n = ++pedido; solta(atual && atual.no); atual = { nome, no: null };
  if (nome) { const no = await toca(nome, 1, true); if (n !== pedido) solta(no); else atual.no = no; }
}
export async function tema(vol) {
  if (!ctx) return;
  if (!musica) { musica = { v: vol }; musica.no = await toca('musica', musica.v, true); } else { musica.v = vol; if (musica.no) musica.no.g.gain.setTargetAtTime(vol, ctx.currentTime, .8); }
}
export function efeito(nome, vol = 1, tom = 1) { if (tocando()) toca(nome, vol, false, tom); }

// sons curtos feitos na hora
function nota(f, t, dur, vol, tipo = 'sine', f2) {
  const o = ctx.createOscillator(), g = ctx.createGain(), i = ctx.currentTime + t; o.type = tipo; o.frequency.setValueAtTime(f, i); if (f2) o.frequency.exponentialRampToValueAtTime(f2, i + dur);
  g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(vol, i + .008); g.gain.exponentialRampToValueAtTime(.0004, i + dur); o.connect(g); g.connect(geral); o.start(i); o.stop(i + dur + .05);
}
function sopro(t, dur, vol, freq, q = 1) {
  const n = ctx.sampleRate * dur | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(geral); s.start(ctx.currentTime + t);
}
export const clique = () => ctx && nota(420, 0, .06, .05, 'triangle');
export const negado = () => { if (ctx) { nota(150, 0, .16, .12, 'triangle'); nota(120, .09, .2, .1, 'triangle'); } };
export const achou = () => { if (ctx) { nota(392, 0, .9, .09); nota(466, .14, 1.1, .08); nota(622, .3, 1.6, .07); } };
export const passos = () => { if (ctx) for (let k = 0; k < 4; k++) sopro(k * .27, .11, .5, k % 2 ? 210 : 170, 1.4); };
export const batida = () => { if (ctx) { nota(58, 0, .5, .5, 'sine', 38); nota(54, .24, .5, .35, 'sine', 36); } };
// o som diferente que o culpado deixou em cada lugar
export function rastro(l) {
  if (!ctx) return;
  if (l === 'sala') for (let k = 0; k < 3; k++) { sopro(k * .7, .45, .5, 2600, .4); nota(440 + 170 * k, k * .7 + .2, .35, .05, 'square'); }
  if (l === 'cozinha') for (let k = 0; k < 5; k++) nota(1240 - k * 14, k * .42, .7, .1 / (k + 1) + .02, 'triangle');
  if (l === 'adega') { for (let k = 0; k < 14; k++) sopro(k * .13, .1, .3, 900 + 120 * (k % 3), 7); nota(1900, 1.95, .5, .07, 'triangle'); }
  if (l === 'estufa') [0, .8, 1.35, 2.3].forEach(t => { sopro(t, .16, 1, 240, 1); nota(2300, t, .22, .04, 'triangle'); });
  if (l === 'relogios') [0, .5, 1, 1.32, 2.1, 2.2, 2.9].forEach(t => sopro(t, .05, .9, 1700, 5));
  if (l === 'revelacao') for (let k = 0; k < 16; k++) sopro(k * .15, .07, .55, 3200, 5);
  if (l === 'garagem') [0, .35, 1.2, 1.5, 2.4].forEach(t => { nota(820, t, .3, .06, 'square'); nota(1310, t + .02, .25, .05, 'triangle'); sopro(t, .08, .6, 400, 2); });
  if (l === 'sotao') [0, 3, 7, 6, 2, 3, -2, 0].forEach((n, k) => nota(1046 * 2 ** (n / 12), k * .36 + (k > 5 ? .25 : 0), 1.1, .07));
}
