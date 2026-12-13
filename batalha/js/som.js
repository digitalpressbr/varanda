// Sons feitos na hora com Web Audio (nenhum arquivo de áudio para baixar).
// Todos têm conteúdo entre 300 e 3.000 Hz, que é o que o alto-falante de celular e tablet consegue tocar:
// grave puro (abaixo de 200 Hz) simplesmente não sai nesses aparelhos.
let ctx = null, mestre = null, eco = null, ruidoBuf = null, curvaDist = null;
let ligado = true, volume = 0.7;
let ambiente = null, motorNo = null, fogoNo = null;

export function configurar(cfg) {
  ligado = cfg.ligado; volume = cfg.volume;
  if (mestre) mestre.gain.value = ligado ? volume : 0;
}

export function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  mestre = ctx.createGain();
  mestre.gain.value = ligado ? volume : 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
  mestre.connect(comp); comp.connect(ctx.destination);

  const sr = ctx.sampleRate;
  ruidoBuf = ctx.createBuffer(1, sr * 2, sr);
  const d = ruidoBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // eco de campo aberto: resposta curta feita de ruído que vai sumindo
  const imp = ctx.createBuffer(2, sr * 1.4, sr);
  for (let c = 0; c < 2; c++) {
    const b = imp.getChannelData(c); let ant = 0;
    for (let i = 0; i < b.length; i++) {
      const t = i / b.length;
      const r = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2);
      ant = ant * 0.55 + r * 0.45;               // tira o chiado agudo do eco
      b[i] = ant * (i < sr * 0.02 ? i / (sr * 0.02) : 1);
    }
  }
  const conv = ctx.createConvolver(); conv.buffer = imp;
  eco = ctx.createGain(); eco.gain.value = 0.9;
  eco.connect(conv); conv.connect(mestre);

  curvaDist = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curvaDist[i] = Math.tanh(x * 3.2); }
  carregarAmostras();
}

// ---------------- sons gravados de uso livre (CC0, ver CREDITOS.md). Enquanto não carregam, ou se faltarem,
// o jogo usa os sons feitos na hora, mais abaixo.
const amostras = {};
const ARQUIVOS_SOM = { tiro1: 'tiro1.mp3', tiro2: 'tiro2.mp3', tiro3: 'tiro3.mp3', escopeta: 'escopeta.mp3', canhao: 'canhao.mp3', canhao2: 'canhao2.mp3',
  explosao: 'explosao.mp3', estouro: 'estouro.mp3', motor: 'motor.wav' };
function carregarAmostras() {
  for (const nome in ARQUIVOS_SOM) {
    fetch('som/' + ARQUIVOS_SOM[nome]).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(dados => new Promise((ok, erro) => ctx.decodeAudioData(dados, ok, erro)))
      .then(buf => { amostras[nome] = buf; }).catch(() => {});
  }
}
// toca um som gravado; devolve false se ele ainda não estiver disponível
function amostra(nome, { vol = 1, taxa = 1, ecoQtd = 0, inicio = 0 } = {}) {
  const b = amostras[nome];
  if (!ctx || !b) return false;
  const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = taxa;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(g); saida(g, ecoQtd);
  src.start(ctx.currentTime + inicio);
  return true;
}

export function suspender() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function retomar() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function saida(no, ecoQtd) {
  no.connect(mestre);
  if (ecoQtd > 0 && eco) { const g = ctx.createGain(); g.gain.value = ecoQtd; no.connect(g); g.connect(eco); }
}

// rajada de ruído filtrado; "f2" faz o filtro escorregar (sopro, explosão)
function ruido({ dur, f, f2, q = 0.8, vol, tipo = 'bandpass', inicio = 0, ataque = 0.002, ecoQtd = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + inicio;
  const s = ctx.createBufferSource(); s.buffer = ruidoBuf;
  const fl = ctx.createBiquadFilter(); fl.type = tipo; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(g); saida(g, ecoQtd);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

// tom com queda de afinação; "dist" passa por distorção e cria harmônicos (o grave fica audível em alto-falante pequeno)
function tom({ f1, f2, dur, vol, tipo = 'square', inicio = 0, ataque = 0.002, dist = false, ecoQtd = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + inicio;
  const o = ctx.createOscillator(); o.type = tipo;
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2 ?? f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  if (dist) {
    const w = ctx.createWaveShaper(); w.curve = curvaDist;
    const pre = ctx.createGain(); pre.gain.value = 1;
    o.connect(pre); pre.connect(w); w.connect(g);
  } else o.connect(g);
  saida(g, ecoQtd);
  o.start(t); o.stop(t + dur + 0.05);
}

// volume conforme a distância (em metros) de quem fez o som
const longe = (d = 0) => 1 / (1 + d / 14);
const var_ = () => 0.93 + Math.random() * 0.14;

export const tocar = {
  // AK-47: gravação de um AK-47 de verdade (três tiros avulsos) + batida grave + ferrolho + eco curto
  ak() {
    if (amostra('tiro' + (1 + (Math.random() * 3 | 0)), { vol: 0.9, taxa: 0.96 + Math.random() * 0.08, ecoQtd: 0.3 })) {
      tom({ f1: 200, f2: 70, dur: 0.08, vol: 0.28, tipo: 'triangle', dist: true });          // soco grave por baixo do estampido
      tom({ f1: 2100, f2: 1500, dur: 0.02, vol: 0.05, tipo: 'square', inicio: 0.05 });        // ferrolho
      ruido({ dur: 0.03, f: 2600, q: 3, vol: 0.06, inicio: 0.07 });                           // cápsula saindo
      return;
    }
    const p = var_();
    ruido({ dur: 0.045, f: 3200 * p, vol: 0.5, tipo: 'highpass', q: 0.5 });
    ruido({ dur: 0.12, f: 950 * p, q: 0.7, vol: 0.6, ecoQtd: 0.25 });
    tom({ f1: 210 * p, f2: 75, dur: 0.09, vol: 0.4, tipo: 'triangle', dist: true });
    tom({ f1: 2100, f2: 1500, dur: 0.02, vol: 0.05, tipo: 'square', inicio: 0.05 });        // ferrolho
    ruido({ dur: 0.03, f: 2600, q: 3, vol: 0.06, inicio: 0.07 });                           // cápsula saindo
    ruido({ dur: 0.22, f: 700 * p, q: 0.5, vol: 0.13, tipo: 'lowpass', inicio: 0.11, ecoQtd: 0.5 });   // estampido voltando da mata
  },
  escopeta(d = 0) {
    if (amostra('escopeta', { vol: 0.8 * longe(d), taxa: 0.82 + Math.random() * 0.08, ecoQtd: 0.5 })) {
      ruido({ dur: 0.035, f: 1500, q: 2, vol: 0.14 * longe(d), inicio: 0.38 });               // bomba para trás
      ruido({ dur: 0.035, f: 1900, q: 2, vol: 0.14 * longe(d), inicio: 0.52 });               // bomba para frente
      return;
    }
    const v = longe(d), p = var_();
    ruido({ dur: 0.06, f: 2200, vol: 0.4 * v, tipo: 'highpass', q: 0.5 });
    ruido({ dur: 0.26, f: 520 * p, q: 0.6, vol: 0.6 * v, ecoQtd: 0.5 });
    tom({ f1: 150 * p, f2: 55, dur: 0.16, vol: 0.4 * v, tipo: 'triangle', dist: true });
    ruido({ dur: 0.035, f: 1500, q: 2, vol: 0.14 * v, inicio: 0.38 });                      // bomba para trás
    ruido({ dur: 0.035, f: 1900, q: 2, vol: 0.14 * v, inicio: 0.52 });                      // bomba para frente
  },
  // canhão do tanque: sopro forte, estalo, estrondo com harmônicos e eco longo
  canhao() {
    if (amostra('canhao', { vol: 1, taxa: 0.8, ecoQtd: 0.9 })) {
      // estampido do canhão: vários estrondos somados, estalo seco, sopro e um eco comprido
      amostra('canhao2', { vol: 0.9, taxa: 0.6, ecoQtd: 0.7 });
      amostra('explosao', { vol: 1, taxa: 0.78, ecoQtd: 0.8, inicio: 0.015 });
      amostra('estouro', { vol: 1, taxa: 0.52 });
      amostra('estouro', { vol: 0.6, taxa: 0.34, inicio: 0.05, ecoQtd: 0.8 });
      ruido({ dur: 0.1, f: 2400, vol: 0.9, tipo: 'highpass', q: 0.5 });
      ruido({ dur: 1.0, f: 3200, f2: 200, q: 0.5, vol: 1, tipo: 'lowpass', ecoQtd: 1 });
      tom({ f1: 200, f2: 36, dur: 1.0, vol: 0.9, tipo: 'sawtooth', dist: true });
      tom({ f1: 110, f2: 30, dur: 1.3, vol: 0.7, tipo: 'triangle', dist: true });
      ruido({ dur: 2.2, f: 480, q: 0.4, vol: 0.32, ecoQtd: 1, inicio: 0.18 });                // trovão rolando ao longe
      tom({ f1: 900, f2: 860, dur: 0.35, vol: 0.05, tipo: 'sine', inicio: 0.05 });            // metal da torre
      tocar.recarga(0.75);
      return;
    }
    ruido({ dur: 0.09, f: 1800, vol: 0.7, tipo: 'highpass', q: 0.5 });
    ruido({ dur: 0.6, f: 2600, f2: 320, q: 0.5, vol: 0.95, tipo: 'lowpass', ecoQtd: 0.9 });
    tom({ f1: 170, f2: 45, dur: 0.65, vol: 0.7, tipo: 'sawtooth', dist: true });
    tom({ f1: 340, f2: 90, dur: 0.3, vol: 0.4, tipo: 'triangle', dist: true });
    ruido({ dur: 1.3, f: 650, q: 0.4, vol: 0.22, ecoQtd: 1, inicio: 0.08 });               // rolo do eco
    tom({ f1: 900, f2: 860, dur: 0.35, vol: 0.05, tipo: 'sine', inicio: 0.05 });           // metal da torre
    tocar.recarga(0.55);
  },
  recarga(inicio = 0) {
    ruido({ dur: 0.05, f: 1200, q: 1.5, vol: 0.18, inicio });
    tom({ f1: 320, f2: 220, dur: 0.07, vol: 0.14, tipo: 'square', inicio: inicio + 0.02 });
    ruido({ dur: 0.06, f: 800, q: 1.2, vol: 0.2, inicio: inicio + 0.28 });
    tom({ f1: 260, f2: 180, dur: 0.09, vol: 0.16, tipo: 'square', inicio: inicio + 0.3 });
  },
  explosao(d = 0) {
    if (amostra('explosao', { vol: 0.95 * longe(d), taxa: 0.9 + Math.random() * 0.25, ecoQtd: 0.6 })) {
      if (d < 25) amostra('estouro', { vol: 0.5 * longe(d), taxa: 0.7 + Math.random() * 0.2 });
      return;
    }
    const v = longe(d);
    ruido({ dur: 0.07, f: 1600, vol: 0.5 * v, tipo: 'highpass', q: 0.5 });
    ruido({ dur: 0.75, f: 2000, f2: 240, q: 0.5, vol: 0.85 * v, tipo: 'lowpass', ecoQtd: 0.8 });
    tom({ f1: 130, f2: 40, dur: 0.55, vol: 0.55 * v, tipo: 'sawtooth', dist: true });
    for (let i = 0; i < 4; i++) ruido({ dur: 0.05, f: 900 + Math.random() * 1500, q: 2, vol: 0.12 * v, inicio: 0.2 + Math.random() * 0.5 });  // destroços
  },
  // trovão ao longe: ronco comprido que vai e volta
  trovao(d = 60) {
    const v = Math.min(1, 1.3 / (1 + d / 45));
    ruido({ dur: 2.6, f: 950, f2: 180, q: 0.4, vol: 0.5 * v, tipo: 'lowpass', ataque: 0.08, ecoQtd: 0.8 });
    ruido({ dur: 1.2, f: 700, q: 0.5, vol: 0.24 * v, inicio: 0.25, ataque: 0.1 });
    tom({ f1: 95, f2: 40, dur: 1.6, vol: 0.3 * v, tipo: 'sawtooth', dist: true, ataque: 0.05 });
    for (let i = 0; i < 3; i++) ruido({ dur: 0.5, f: 500 + Math.random() * 500, q: 0.6, vol: 0.2 * v, inicio: 0.5 + i * 0.45 + Math.random() * 0.2, ataque: 0.05 });
  },
  // raio caindo perto: estalo seco, estrondo e o trovão por cima
  raio(d = 0) {
    const v = longe(d * 0.5);
    ruido({ dur: 0.09, f: 3200, vol: 0.7 * v, tipo: 'highpass', q: 0.5 });
    ruido({ dur: 0.5, f: 2600, f2: 500, q: 0.6, vol: 0.7 * v, ecoQtd: 0.7 });
    if (!amostra('explosao', { vol: 0.7 * v, taxa: 0.75, ecoQtd: 0.8 })) tom({ f1: 160, f2: 40, dur: 0.8, vol: 0.5 * v, tipo: 'sawtooth', dist: true });
    tocar.trovao(d * 0.4);
  },
  // bala batendo na lataria
  metal(d = 0) {
    const v = longe(d);
    tom({ f1: 1900 + Math.random() * 600, f2: 900, dur: 0.07, vol: 0.2 * v, tipo: 'square' });
    ruido({ dur: 0.05, f: 3000, q: 1.5, vol: 0.22 * v });
  },
  cabecaSolta() {
    tom({ f1: 300, f2: 1200, dur: 0.5, vol: 0.25, tipo: 'sawtooth' });
    ruido({ dur: 0.4, f: 800, f2: 3000, q: 0.8, vol: 0.25 });
    tom({ f1: 1400, f2: 1400, dur: 0.08, vol: 0.2, tipo: 'square', inicio: 0.45 });
  },
  cabecaEncaixa() {
    tom({ f1: 900, f2: 300, dur: 0.25, vol: 0.25, tipo: 'sawtooth' });
    ruido({ dur: 0.08, f: 1500, q: 1, vol: 0.4, inicio: 0.22 });
    tom({ f1: 500, f2: 520, dur: 0.1, vol: 0.2, tipo: 'square', inicio: 0.24 });
  },
  desvio() { ruido({ dur: 0.22, f: 600, f2: 2600, q: 1.4, vol: 0.3 }); },
  // fase 5: espada cortando o ar, espada cravando no chão, defesa ligando e tiro batendo no escudo ou na espada
  espada(d = 0) {
    const v = longe(d);
    ruido({ dur: 0.34, f: 700, f2: 3200, q: 1.6, vol: 0.34 * v });
    tom({ f1: 520, f2: 1500, dur: 0.3, vol: 0.07 * v, tipo: 'sawtooth' });
  },
  espadaCrava(d = 0) {
    const v = longe(d);
    tom({ f1: 1500, f2: 700, dur: 0.32, vol: 0.2 * v, tipo: 'triangle' });
    ruido({ dur: 0.16, f: 1800, q: 1, vol: 0.4 * v });
    tom({ f1: 320, f2: 110, dur: 0.22, vol: 0.4 * v, tipo: 'triangle', dist: true });
  },
  defesa() {
    tom({ f1: 500, f2: 1400, dur: 0.4, vol: 0.2, tipo: 'sine' });
    tom({ f1: 750, f2: 2100, dur: 0.4, vol: 0.12, tipo: 'triangle', inicio: 0.05 });
    tom({ f1: 1400, f2: 1400, dur: 0.16, vol: 0.14, tipo: 'square', inicio: 0.42 });
  },
  rebate(d = 0) {
    const v = longe(d);
    tom({ f1: 2300 + Math.random() * 500, f2: 1500, dur: 0.11, vol: 0.24 * v, tipo: 'triangle' });
    tom({ f1: 3400, f2: 2900, dur: 0.07, vol: 0.1 * v, tipo: 'sine' });
    ruido({ dur: 0.05, f: 3600, q: 1.6, vol: 0.18 * v });
  },
  golpe() { ruido({ dur: 0.16, f: 500, f2: 2000, q: 1.2, vol: 0.3 }); },
  impacto() {
    tom({ f1: 280, f2: 90, dur: 0.11, vol: 0.4, tipo: 'triangle', dist: true });
    ruido({ dur: 0.07, f: 1400, q: 0.8, vol: 0.3 });
    tom({ f1: 1700, f2: 1200, dur: 0.06, vol: 0.08, tipo: 'square' });
  },
  acerto() {
    tom({ f1: 1350, f2: 950, dur: 0.045, vol: 0.09, tipo: 'square' });
    tom({ f1: 2700, f2: 2500, dur: 0.035, vol: 0.05, tipo: 'sine' });
  },
  ricochete() { ruido({ dur: 0.05, f: 1100, q: 0.9, vol: 0.1, tipo: 'bandpass' }); },
  semMunicao() {
    ruido({ dur: 0.025, f: 2200, q: 2, vol: 0.2 });
    tom({ f1: 900, f2: 700, dur: 0.03, vol: 0.1, tipo: 'square', inicio: 0.01 });
  },
  pegar() {
    tom({ f1: 660, f2: 990, dur: 0.12, vol: 0.16, tipo: 'triangle' });
    tom({ f1: 990, f2: 1320, dur: 0.14, vol: 0.14, tipo: 'triangle', inicio: 0.08 });
    ruido({ dur: 0.05, f: 1800, q: 2, vol: 0.1 });                                          // metal da caixa
  },
  dano() {
    tom({ f1: 420, f2: 160, dur: 0.2, vol: 0.25, tipo: 'sawtooth', dist: true });
    ruido({ dur: 0.1, f: 900, q: 0.7, vol: 0.2 });
  },
  robo(d = 0) {
    const v = longe(d), b = 600 + Math.random() * 500;
    tom({ f1: b, f2: b * 1.5, dur: 0.06, vol: 0.09 * v, tipo: 'square' });
    tom({ f1: b * 1.5, f2: b, dur: 0.06, vol: 0.09 * v, tipo: 'square', inicio: 0.07 });
    tom({ f1: b * 2, f2: b * 2, dur: 0.04, vol: 0.06 * v, tipo: 'square', inicio: 0.15 });
  },
  lamina(d = 0) {
    const v = longe(d);
    ruido({ dur: 0.22, f: 1500, f2: 4500, q: 2.5, vol: 0.22 * v });
    tom({ f1: 1800, f2: 2600, dur: 0.18, vol: 0.05 * v, tipo: 'sine' });
  },
  aviso() {
    tom({ f1: 520, f2: 520, dur: 0.12, vol: 0.18, tipo: 'square' });
    tom({ f1: 740, f2: 740, dur: 0.14, vol: 0.18, tipo: 'square', inicio: 0.15 });
  },
  investida() {
    ruido({ dur: 0.55, f: 500, f2: 2600, q: 0.8, vol: 0.32 });
    tom({ f1: 300, f2: 950, dur: 0.45, vol: 0.12, tipo: 'sawtooth' });
  },
  // bichos-robô: rosnado antes do bote, uivo quando a matilha chega, rugido do urso e a mordida
  rosnado(d = 0) {
    const v = longe(d);
    tom({ f1: 230, f2: 150, dur: 0.42, vol: 0.26 * v, tipo: 'sawtooth', dist: true });
    ruido({ dur: 0.42, f: 520, f2: 900, q: 1.6, vol: 0.2 * v });
  },
  uivo() {
    tom({ f1: 430, f2: 780, dur: 0.5, vol: 0.13, tipo: 'triangle', ataque: 0.08, ecoQtd: 0.5 });
    tom({ f1: 780, f2: 520, dur: 0.9, vol: 0.13, tipo: 'triangle', inicio: 0.48, ataque: 0.01, ecoQtd: 0.5 });
  },
  rugido(d = 0) {
    const v = longe(d * 0.6);
    tom({ f1: 260, f2: 120, dur: 0.95, vol: 0.34 * v, tipo: 'sawtooth', dist: true, ataque: 0.05, ecoQtd: 0.35 });
    ruido({ dur: 0.95, f: 380, f2: 1300, q: 0.9, vol: 0.3 * v, ataque: 0.06, ecoQtd: 0.35 });
    ruido({ dur: 0.5, f: 1800, q: 2, vol: 0.08 * v, inicio: 0.2 });
  },
  mordida(d = 0) {
    const v = longe(d);
    ruido({ dur: 0.08, f: 1700, q: 1.5, vol: 0.3 * v });
    tom({ f1: 900, f2: 380, dur: 0.1, vol: 0.16 * v, tipo: 'square' });
  },
  // serra do robô-serra acelerando para o rasante
  serra(d = 0) {
    const v = longe(d);
    tom({ f1: 520, f2: 1500, dur: 0.55, vol: 0.1 * v, tipo: 'sawtooth' });
    ruido({ dur: 0.55, f: 2200, f2: 5200, q: 3, vol: 0.16 * v });
  },
  // chefe lançando o desentupidor: sopro curto e um "ploc" de borracha
  lancar(d = 0) {
    const v = longe(d);
    ruido({ dur: 0.28, f: 700, f2: 2400, q: 1.1, vol: 0.3 * v });
    tom({ f1: 420, f2: 180, dur: 0.12, vol: 0.2 * v, tipo: 'triangle', dist: true });
  },
  // desentupidor batendo no chão ou na pedra
  ploc(d = 0) {
    const v = longe(d);
    tom({ f1: 330, f2: 120, dur: 0.1, vol: 0.3 * v, tipo: 'sine', dist: true });
    ruido({ dur: 0.06, f: 1300, q: 1.5, vol: 0.2 * v });
  },
  // descarga: o chefe abre a caixa da privada para pegar mais desentupidores
  descarga() {
    ruido({ dur: 1.1, f: 2600, f2: 500, q: 0.7, vol: 0.3 });
    tom({ f1: 520, f2: 240, dur: 0.9, vol: 0.08, tipo: 'sine', inicio: 0.1 });
    ruido({ dur: 0.5, f: 900, f2: 350, q: 1.2, vol: 0.16, inicio: 0.9 });
  },
  // soldado mirando (bipe curto) e o tiro de laser dele
  laserMira(d = 0) { const v = longe(d); tom({ f1: 1500, f2: 1900, dur: 0.09, vol: 0.1 * v, tipo: 'square' }); tom({ f1: 1900, f2: 2300, dur: 0.09, vol: 0.1 * v, tipo: 'square', inicio: 0.13 }); },
  laserTiro(d = 0) {
    const v = longe(d);
    tom({ f1: 2400, f2: 420, dur: 0.2, vol: 0.2 * v, tipo: 'sawtooth' });
    ruido({ dur: 0.12, f: 2600, f2: 900, q: 1.4, vol: 0.16 * v });
  },
  // bala batendo no tronco da árvore
  madeira(d = 0) { const v = longe(d); tom({ f1: 520, f2: 210, dur: 0.07, vol: 0.2 * v, tipo: 'triangle', dist: true }); ruido({ dur: 0.05, f: 1500, q: 1.2, vol: 0.16 * v }); },
  // Caixa de Som Gigante: os falantes carregando e a onda de som saindo
  ondaAviso() {
    tom({ f1: 260, f2: 620, dur: 0.85, vol: 0.14, tipo: 'sawtooth', dist: true });
    ruido({ dur: 0.85, f: 500, f2: 1900, q: 1.2, vol: 0.12 });
  },
  ondaSonora() {
    tom({ f1: 520, f2: 130, dur: 0.75, vol: 0.34, tipo: 'sawtooth', dist: true, ecoQtd: 0.3 });
    tom({ f1: 780, f2: 200, dur: 0.55, vol: 0.16, tipo: 'square' });
    ruido({ dur: 0.9, f: 1400, f2: 380, q: 0.7, vol: 0.3, ecoQtd: 0.3 });
  },
  pisada(d = 0) { const v = longe(d); tom({ f1: 300, f2: 110, dur: 0.16, vol: 0.34 * v, tipo: 'sine', dist: true }); ruido({ dur: 0.18, f: 520, f2: 260, q: 0.8, vol: 0.26 * v }); },
  // braço de metal caindo no chão
  bracoCai() {
    tom({ f1: 900, f2: 300, dur: 0.5, vol: 0.2, tipo: 'square', ecoQtd: 0.3 });
    tom({ f1: 1330, f2: 610, dur: 0.6, vol: 0.14, tipo: 'triangle', ecoQtd: 0.3 });
    ruido({ dur: 0.45, f: 900, f2: 300, q: 0.7, vol: 0.4, ecoQtd: 0.3 });
  },
  // choque do fio elétrico
  choque(d = 0) {
    const v = longe(d);
    for (let i = 0; i < 4; i++) { ruido({ dur: 0.07, f: 2400 + i * 300, q: 2.2, vol: 0.26 * v, inicio: i * 0.08 }); tom({ f1: 620, f2: 600, dur: 0.06, vol: 0.14 * v, tipo: 'square', dist: true, inicio: i * 0.08 }); }
  },
  zumbidoFio(d = 0) { const v = longe(d); ruido({ dur: 0.12, f: 2800, q: 3, vol: 0.09 * v }); tom({ f1: 480, f2: 470, dur: 0.12, vol: 0.05 * v, tipo: 'square', dist: true }); },
  // pontos somando na tela de resultado
  ponto(i = 0) { tom({ f1: 700 + i * 90, f2: 760 + i * 90, dur: 0.09, vol: 0.14, tipo: 'triangle' }); },
  recorde() {
    [660, 880, 1100, 1320].forEach((f, i) => tom({ f1: f, f2: f, dur: 0.16, vol: 0.16, tipo: 'triangle', inicio: i * 0.11 }));
  },
  // bola de fogo descendo: assobio que cai e ronco que cresce até o impacto
  bolaFogo(dur = 2.2) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(260, t + dur);
    const fo = ctx.createBiquadFilter(); fo.type = 'bandpass'; fo.frequency.value = 900; fo.Q.value = 0.6;
    const go = ctx.createGain(); go.gain.setValueAtTime(0.0001, t); go.gain.exponentialRampToValueAtTime(0.16, t + dur);
    go.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    o.connect(fo); fo.connect(go); saida(go, 0.4); o.start(t); o.stop(t + dur + 0.1);
    const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
    const fr = ctx.createBiquadFilter(); fr.type = 'bandpass'; fr.Q.value = 0.5;
    fr.frequency.setValueAtTime(400, t); fr.frequency.exponentialRampToValueAtTime(1500, t + dur);
    const gr = ctx.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.exponentialRampToValueAtTime(0.55, t + dur);
    gr.gain.linearRampToValueAtTime(0.0001, t + dur + 0.06);
    s.connect(fr); fr.connect(gr); saida(gr, 0.5); s.start(t); s.stop(t + dur + 0.1);
  },
  impactoFogo(d = 0) {
    tocar.explosao(d * 0.5);
    ruido({ dur: 1.1, f: 500, f2: 1600, q: 0.5, vol: 0.4 * longe(d), ecoQtd: 0.4 });       // labareda subindo
  },
  arvoreRangendo(d = 0) {
    const v = longe(d);
    tom({ f1: 300, f2: 150, dur: 1.1, vol: 0.2 * v, tipo: 'sawtooth', dist: true, ataque: 0.2 });
    for (let i = 0; i < 6; i++) ruido({ dur: 0.04, f: 1800 + Math.random() * 1500, q: 1.5, vol: 0.3 * v, inicio: 0.15 + i * 0.16 + Math.random() * 0.08 });  // estalos da madeira
  },
  arvoreCaiu(d = 0) {
    const v = longe(d);
    ruido({ dur: 0.5, f: 1200, f2: 250, q: 0.5, vol: 0.8 * v, tipo: 'lowpass', ecoQtd: 0.6 });
    tom({ f1: 150, f2: 45, dur: 0.4, vol: 0.5 * v, tipo: 'sawtooth', dist: true });
    ruido({ dur: 0.9, f: 2600, q: 0.6, vol: 0.25 * v, inicio: 0.05 });                      // galhos e folhas
  },
  passo(i = 0) {
    ruido({ dur: 0.07, f: i % 2 ? 700 : 850, q: 0.9, vol: 0.11, tipo: 'bandpass' });
    tom({ f1: 170, f2: 90, dur: 0.05, vol: 0.07, tipo: 'triangle', dist: true });
  },
  entrar() {
    ruido({ dur: 0.08, f: 900, q: 1.2, vol: 0.3 });
    tom({ f1: 260, f2: 170, dur: 0.12, vol: 0.25, tipo: 'square', dist: true });
    ruido({ dur: 0.1, f: 600, q: 1, vol: 0.3, inicio: 0.22 });                              // escotilha fechando
    tom({ f1: 200, f2: 140, dur: 0.14, vol: 0.2, tipo: 'square', dist: true, inicio: 0.22 });
  },
  batidaTanque() {
    ruido({ dur: 0.15, f: 700, q: 0.8, vol: 0.45 });
    tom({ f1: 520, f2: 300, dur: 0.25, vol: 0.2, tipo: 'triangle', dist: true });
  },
  vitoria() { [523, 659, 784, 1046].forEach((f, i) => tom({ f1: f, f2: f, dur: 0.28, vol: 0.2, tipo: 'triangle', inicio: i * 0.14, ecoQtd: 0.3 })); },
  vida() { [440, 330, 247].forEach((f, i) => tom({ f1: f, f2: f * 0.9, dur: 0.22, vol: 0.18, tipo: 'triangle', inicio: i * 0.15 })); },
  checkpoint() { [784, 1046].forEach((f, i) => tom({ f1: f, f2: f, dur: 0.15, vol: 0.12, tipo: 'sine', inicio: i * 0.1 })); },
  clique() { tom({ f1: 800, f2: 600, dur: 0.04, vol: 0.1, tipo: 'triangle' }); },
};

// ---------------- sons contínuos
// Esteiras do tanque andando: o ronco das lagartas no chão, a batida de cada sapata de aço e o rangido,
// feitos uma vez e tocados em laço. Parado não toca; quanto mais rápido, mais forte e mais batidas por segundo.
let esteiraNo = null;
function criarEsteiras() {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2), emenda = Math.floor(sr * 0.08), K = 24;      // K batidas por volta do laço
  const buf = ctx.createBuffer(1, n, sr), b = buf.getChannelData(0);
  const nivelar = (v, alvo, porPico) => { let m = 0; if (porPico) { for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(v[i])); } else { for (let i = 0; i < n; i++) m += v[i] * v[i]; m = Math.sqrt(m / n); } const k = alvo / (m || 1); for (let i = 0; i < n; i++) v[i] *= k; };
  // 1) corpo: o ronco das lagartas rolando no chão, na faixa que alto-falante pequeno toca (150 a 900 Hz),
  //    pulsando no ritmo das batidas; o fim é emendado no começo para o laço não estalar
  const bruto = new Float32Array(n + emenda); let l1 = 0, l2 = 0, l3 = 0, lento = 0;
  for (let i = 0; i < bruto.length + 4000; i++) {            // três filtros em fila tiram o chiado e deixam só o ronco
    const r = Math.random() * 2 - 1; l1 = l1 * 0.8 + r * 0.2; l2 = l2 * 0.8 + l1 * 0.2; l3 = l3 * 0.8 + l2 * 0.2; lento = lento * 0.95 + l3 * 0.05;
    if (i >= 4000) bruto[i - 4000] = l3 - lento;
  }
  const corpo = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = i < emenda ? bruto[i] * (i / emenda) + bruto[n + i] * (1 - i / emenda) : bruto[i]; corpo[i] = v * (0.72 + 0.28 * Math.sin(6.283 * K * i / n)); }
  nivelar(corpo, 0.17);
  // 2) batida de cada sapata de aço na roda e no chão, alternando um lado e o outro
  const bate = new Float32Array(n);
  for (let k = 0; k < K; k++) {
    const ini = Math.floor((k / K) * n + (k % 2 ? sr * 0.011 : 0)), forca = 0.45 + Math.random() * 0.55;
    const f1 = 1500 + Math.random() * 600, f2 = 2700 + Math.random() * 800, comp = Math.floor(sr * 0.07);
    for (let i = 0; i < comp; i++) {
      const t = i / sr, e = Math.exp(-t * 60), j = (ini + i) % n;
      bate[j] += ((Math.random() * 2 - 1) * Math.exp(-t * 130) * 0.8 + Math.sin(6.283 * f1 * t) * e * 0.45 + Math.sin(6.283 * f2 * t) * e * 0.28 + Math.sin(6.283 * 430 * t) * Math.exp(-t * 45) * 0.7) * forca;
    }
  }
  nivelar(bate, 0.62, true);
  // 3) rangido do metal sem graxa, subindo e descendo
  const range = new Float32Array(n);
  for (let k = 0; k < 5; k++) {
    const ini = Math.floor((k / 5 + 0.05) * n), comp = Math.floor(sr * (0.14 + Math.random() * 0.1)), f0 = 2000 + Math.random() * 700;
    for (let i = 0; i < comp; i++) { const t = i / sr, u = i / comp, j = (ini + i) % n; range[j] += Math.sin(6.283 * (f0 + 600 * Math.sin(Math.PI * u)) * t) * Math.sin(Math.PI * u); }
  }
  nivelar(range, 0.11, true);
  for (let i = 0; i < n; i++) b[i] = Math.tanh((corpo[i] + bate[i] + range[i]) * 1.5);
  nivelar(b, 0.9, true);
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5200;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); saida(g, 0.15); src.start();
  esteiraNo = { src, g, buf, vol: 0, taxa: 0 };
}
function esteiras(ativo, v) {
  if (!esteiraNo) { if (!ativo || v < 0.03) return; criarEsteiras(); }
  const t = ctx.currentTime, forca = ativo ? Math.min(1, v) : 0;
  esteiraNo.vol = forca < 0.03 ? 0 : 0.18 + forca * 0.5; esteiraNo.taxa = 0.55 + forca * 0.85;
  esteiraNo.g.gain.setTargetAtTime(esteiraNo.vol, t, 0.12);
  esteiraNo.src.playbackRate.setTargetAtTime(esteiraNo.taxa, t, 0.2);
}

// Para os testes: o que as esteiras estão tocando agora.
export const estadoEsteiras = () => esteiraNo && { vol: esteiraNo.vol, taxa: esteiraNo.taxa, buf: esteiraNo.buf };

// Motor do tanque: liga ao entrar; o ronco sobe com a velocidade. Junto vão as esteiras.
export function motor(ativo, vel = 0) {
  if (!ctx) return;
  esteiras(ativo, Math.abs(vel));
  if (!motorNo && amostras.motor) {
    if (!ativo) return;
    // motor gravado, em laço: a rotação sobe com a velocidade
    const src = ctx.createBufferSource(); src.buffer = amostras.motor; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(mestre); src.start();
    motorNo = { gravado: true, src, g };
  }
  if (motorNo && motorNo.gravado) {
    const t = ctx.currentTime, v = Math.min(1, Math.abs(vel));
    motorNo.g.gain.setTargetAtTime(ativo ? 0.3 + v * 0.42 : 0, t, 0.15);
    motorNo.src.playbackRate.setTargetAtTime(0.74 + v * 0.66, t, 0.25);        // parado em marcha lenta; andando, acelera
    return;
  }
  if (!motorNo) {
    if (!ativo) return;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 52;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 26;
    const w = ctx.createWaveShaper(); w.curve = curvaDist;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 11;
    const lg = ctx.createGain(); lg.gain.value = 0.05;
    lfo.connect(lg); lg.connect(g.gain);
    const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;       // esteira
    const fs = ctx.createBiquadFilter(); fs.type = 'bandpass'; fs.frequency.value = 1100; fs.Q.value = 0.7;
    const gs = ctx.createGain(); gs.gain.value = 0;
    o.connect(w); o2.connect(w); w.connect(f); f.connect(g); g.connect(mestre);
    s.connect(fs); fs.connect(gs); gs.connect(mestre);
    o.start(); o2.start(); lfo.start(); s.start();
    motorNo = { o, o2, f, g, gs, lfo };
  }
  const t = ctx.currentTime, v = Math.min(1, Math.abs(vel));
  motorNo.g.gain.setTargetAtTime(ativo ? 0.1 + v * 0.1 : 0, t, 0.15);
  motorNo.gs.gain.setTargetAtTime(ativo ? v * 0.09 : 0, t, 0.15);
  motorNo.o.frequency.setTargetAtTime(52 + v * 46, t, 0.2);
  motorNo.o2.frequency.setTargetAtTime(26 + v * 23, t, 0.2);
  motorNo.f.frequency.setTargetAtTime(650 + v * 700, t, 0.2);
  motorNo.lfo.frequency.setTargetAtTime(11 + v * 12, t, 0.2);
}

// Fogo crepitando: "forca" de 0 a 1 (já contando a distância até a árvore).
export function fogo(forca) {
  if (!ctx) return;
  if (!fogoNo) {
    if (forca <= 0) return;
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, sr * 4, sr), b = buf.getChannelData(0);
    let ant = 0, estalo = 0;
    for (let i = 0; i < b.length; i++) {
      ant = ant * 0.8 + (Math.random() * 2 - 1) * 0.2;                 // sopro da chama
      if (Math.random() < 0.0012) estalo = 0.6 + Math.random() * 0.4;  // estalos da lenha
      estalo *= 0.992;
      b[i] = ant * 0.5 + (Math.random() * 2 - 1) * estalo * 0.6;
    }
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.35;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(mestre); s.start();
    fogoNo = { g };
  }
  fogoNo.g.gain.setTargetAtTime(Math.max(0, Math.min(1, forca)) * 0.6, ctx.currentTime, 0.2);
}

// Chuva caindo na mata: "forca" de 0 a 1.
let chuvaNo = null;
export function chuva(forca) {
  if (!ctx) return;
  if (!chuvaNo) {
    if (forca <= 0) return;
    const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 0.25;
    const f2 = ctx.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 450;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(f2); f2.connect(g); g.connect(mestre); s.start();
    chuvaNo = { g };
  }
  chuvaNo.g.gain.setTargetAtTime(Math.max(0, Math.min(1, forca)) * 0.17, ctx.currentTime, 0.6);
}
export const estadoChuva = () => chuvaNo && chuvaNo.g.gain.value;

export function pararContinuos() { motor(false); fogo(0); chuva(0); }

// Vento leve nas folhas e passarinhos de vez em quando.
export function ambienteLigar() {
  if (!ctx || ambiente) return;
  const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.3;
  const g = ctx.createGain(); g.gain.value = 0.035;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lg = ctx.createGain(); lg.gain.value = 0.02;
  lfo.connect(lg); lg.connect(g.gain); lfo.start();
  s.connect(f); f.connect(g); g.connect(mestre); s.start();
  const passaro = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (Math.random() < 0.55) {
      const b = 2300 + Math.random() * 1300, n = 2 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) tom({ f1: b * (1 + i * 0.05), f2: b * 1.25, dur: 0.07, vol: 0.035, tipo: 'sine', inicio: i * 0.11 });
    }
  }, 2300);
  ambiente = { s, lfo, passaro };
}

export function ambienteDesligar() {
  if (!ambiente) return;
  try { ambiente.s.stop(); ambiente.lfo.stop(); } catch (e) {}
  clearInterval(ambiente.passaro); ambiente = null;
  pararContinuos();
}
