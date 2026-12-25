// Cena final: a luz volta, o detetive aponta o culpado, a reconstituição da partida, a prisão e a viatura indo embora.
import { PESSOA, ARMA, MOTIVO, LUGAR, RELOGIO } from './textos.js';
import { chuva } from './cenario.js';
import * as som from './som.js';
const caixa = document.getElementById('cena');
const PASSO = 5000;
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const giro = '<div class="giro"></div><div class="giro b"></div>';
const filmes = {};   // o vídeo vai para a memória antes, para tocar também pela cópia guardada no aparelho
const carregaFilme = async arq => { if (!filmes[arq]) try { const r = await fetch(`img/${arq}.mp4`); if (r.ok) filmes[arq] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); } catch (e) {} };
const video = (arq, capa) => `<div class="img" style="background-image:url(${capa})"></div><video src="${filmes[arq] || `img/${arq}.mp4`}" muted playsinline preload="auto"></video>`;

// quem prendeu quem, na visão deste jogador
export function prisoes(v) {
  const meu = { nome: v.nome, detetive: v.detetive, caso: v.fim.casoRival }, dele = { nome: v.rival && v.rival.nome, detetive: v.rival && v.rival.detetive, caso: v.meuCrime };
  const l = [v.eu, 1 - v.eu].filter(i => v.fim.presos[i]).map(i => (i === v.eu ? meu : dele));
  return v.fim.vencedor >= 0 ? l.filter((x, k) => l.length === 1 || (x === meu) === (v.fim.vencedor === v.eu)) : l;
}
function roteiro(v) {
  const q = [], ps = prisoes(v);
  if (!ps.length) {
    q.push({ html: '<div class="img vai" style="background-image:url(img/lugar-sala.webp)"></div>', texto: 'A luz voltou, mas ninguém provou quem foi.', som: () => som.efeito('trovao', .9) });
    q.push({ html: video('fuga', 'img/cena-fuga.webp'), texto: 'Na confusão, o culpado correu até a garagem de barcos.', chuva: true, som: () => som.efeito('trovao', .7) });
    q.push({ html: '<div class="img vem" style="background-image:url(img/cena-fuga.webp)"></div>', texto: 'E sumiu na represa antes de o sol nascer.', chuva: true });
    return q;
  }
  for (const { nome, detetive, caso: c } of ps) {
    const ultimo = c === ps[ps.length - 1].caso;
    const s = PESSOA[c.culpado][0], d = PESSOA[detetive][0];
    q.push({ html: `<div class="img vai" style="background-image:url(img/lugar-sala.webp)"></div><div class="gente esq" style="background-image:url(img/pessoa-${detetive}.webp)"></div><div class="gente dir" style="background-image:url(img/pessoa-${c.culpado}.webp)"></div>`, texto: `A luz voltou. ${d} aponta: foi ${s}.`, som: () => { som.efeito('trovao', .9); som.batida(); } });
    q.push({ html: `<div class="img vem" style="background-image:url(img/lugar-${c.lugar}.webp)"></div><img class="prova" src="img/arma-${c.arma}.webp" alt="">`, texto: `${RELOGIO(c.minuto)}, ${LUGAR[c.lugar][1]}.<br>${ARMA[c.arma]}. Motivo: ${MOTIVO[c.motivo][0].toLowerCase()}.`, som: () => { som.batida(); setTimeout(som.batida, 1300); } });
    q.push({ html: `<div class="img vem" style="background-image:url(img/prisao-${detetive}-${c.culpado}.webp)"></div>${giro}`, texto: `${s} sai do casarão algemad${['violeta', 'celeste', 'lorena', 'nina'].includes(c.culpado) ? 'a' : 'o'}.`, chuva: true, som: () => { som.efeito('algema'); som.efeito('sirene', .5); } });
    if (ultimo) q.push({ html: video('viatura', 'img/cena-casa.webp'), texto: ps.length > 1 ? 'Os dois crimes foram desvendados.' : `Caso encerrado por ${esc(nome)}.`, chuva: true, som: () => som.efeito('sirene', .3) });
  }
  return q;
}
export function mostrar(v, fim) {
  const q = roteiro(v); let k = -1, t = 0, vivo = true, chove = false;
  caixa.innerHTML = '<div class="quadroCena"></div><div class="quadroCena"></div><canvas></canvas><div class="legenda"></div><button class="bt pular">Pular</button>'; caixa.classList.remove('oculto');
  const [a, b] = caixa.querySelectorAll('.quadroCena'), leg = caixa.querySelector('.legenda');
  chuva(caixa.querySelector('canvas'), () => vivo && chove);
  const acabou = () => { if (!vivo) return; vivo = false; clearTimeout(t); caixa.classList.add('oculto'); caixa.innerHTML = ''; som.tema(.25); fim(); };
  const proximo = () => {
    if (++k >= q.length) return acabou();
    const p = q[k], n = k % 2 ? b : a, o = k % 2 ? a : b; n.innerHTML = p.html; n.classList.add('viva'); o.classList.remove('viva'); leg.innerHTML = p.texto;
    const vd = n.querySelector('video'); if (vd) vd.play().catch(() => {});
    if (p.chuva && !chove) { chove = true; chuva(caixa.querySelector('canvas'), () => vivo && chove); } if (!p.chuva) chove = false;
    if (p.som) p.som(); t = setTimeout(proximo, PASSO);
  };
  caixa.querySelector('.pular').onclick = acabou; som.ambiente(null); som.tema(.55); proximo();
}
// deixa as imagens da cena prontas antes de começar
export const preparar = v => Promise.race([Promise.all(prisoes(v).map(p => { const i = new Image(); i.src = `img/prisao-${p.detetive}-${p.caso.culpado}.webp`; return i.decode().catch(() => {}); }).concat(carregaFilme(prisoes(v).length ? 'viatura' : 'fuga'))), new Promise(r => setTimeout(r, 4000))]);
