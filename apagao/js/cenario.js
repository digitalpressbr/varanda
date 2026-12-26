// Fundo, pessoa em cena, chuva e relâmpago
import * as som from './som.js';
const $ = id => document.getElementById(id);
let atual = '', vez = 0, chovendo = false;
export const foto = l => l === 'casa' || l === 'fuga' ? `img/cena-${l}.webp` : `img/lugar-${l}.webp`;
export function fundo(lugar, quem, escuro) {
  document.body.classList.toggle('escuro', !!escuro);
  if (lugar !== atual) {
    atual = lugar; const a = $(vez ? 'fundoA' : 'fundoB'), b = $(vez ? 'fundoB' : 'fundoA'); vez = 1 - vez;
    a.style.backgroundImage = `url(${foto(lugar)})`; a.classList.add('viva'); b.classList.remove('viva');
    chovendo = lugar === 'casa'; if (chovendo) quadro();
  }
  const p = $('pessoa'); if (quem) p.style.backgroundImage = `url(img/pessoa-${quem}.webp)`; p.classList.toggle('viva', !!quem);
}
// perto = raio que cai ao lado: clarão duplo e estalo quase junto
export function raio(forte, perto) { const r = $('raio'); r.classList.add('agora'); setTimeout(() => r.classList.remove('agora'), 130); if (perto) setTimeout(() => { r.classList.add('agora'); setTimeout(() => r.classList.remove('agora'), 90); }, 230); setTimeout(() => som.efeito(perto ? 'trovao-perto' : 'trovao', perto ? .9 : forte ? 1.4 : .45, .88 + Math.random() * .2), forte ? 150 : 900); }
export function chuva(tela, ativa) {                        // desenha até ativa() dizer que acabou
  const c = tela.getContext('2d'), g = []; let antes = 0;
  const passo = t => {
    if (!ativa()) { c.clearRect(0, 0, tela.width, tela.height); return; }
    requestAnimationFrame(passo); if (document.hidden || t - antes < 30) return; antes = t;
    const L = innerWidth, A = innerHeight; if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; }
    while (g.length < 110) g.push({ x: Math.random(), y: Math.random(), v: .03 + Math.random() * .035 });
    c.clearRect(0, 0, L, A); c.strokeStyle = 'rgba(190,212,240,.32)'; c.lineWidth = 1; c.beginPath();
    for (const p of g) { p.y += p.v; p.x -= p.v * .12; if (p.y > 1) { p.y = -.05; p.x = Math.random() * 1.1; } c.moveTo(p.x * L, p.y * A); c.lineTo(p.x * L - p.v * 60, p.y * A + p.v * A * .7); }
    c.stroke();
  };
  requestAnimationFrame(passo);
}
let rodando = false;
function quadro() { if (rodando) return; rodando = true; chuva($('chuva'), () => chovendo || (rodando = false)); }
// na capa a tempestade está em cima da casa: raio logo ao abrir e outro a cada 9 a 17 segundos; dentro da casa ela fica longe
let naCapa = false, tRaio = 0;
function tempestade() { clearTimeout(tRaio); tRaio = setTimeout(() => { if (!document.hidden) naCapa ? raio(true, Math.random() < .45) : raio(); tempestade(); }, naCapa ? 9000 + Math.random() * 8000 : 22000 + Math.random() * 30000); }
export function capa(sim) { if (sim === naCapa) return; naCapa = sim; tempestade(); }
export function abertura() { setTimeout(() => { if (naCapa && !document.hidden) { raio(true, true); tempestade(); } }, 900); }
tempestade();
