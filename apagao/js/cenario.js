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
export function raio(forte) { const r = $('raio'); r.classList.add('agora'); setTimeout(() => r.classList.remove('agora'), 130); setTimeout(() => som.efeito('trovao', forte ? .9 : .45), forte ? 150 : 900); }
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
(function tempestade() { setTimeout(() => { if (!document.hidden) raio(); tempestade(); }, 22000 + Math.random() * 30000); })();
