// O que cada pista é, como aparece na cena e como fica na foto ampliada
import { ARMA, MOTIVO, RELOGIO } from './textos.js';
import { COMODO, TAMANHO } from './lugares.js';
const img = u => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nao(new Error('Não abriu a pista.')); i.src = u; });
const DA_ARMA = { taca: 'Ainda tem veneno no fundo, e o vidrinho ficou ao lado.', faca: 'A lâmina está suja de sangue.', tesoura: 'Tem sangue na ponta.', remo: 'Tem sangue na madeira.', estatueta: 'Tem sangue na base.', peso: 'Tem uma mancha escura no metal.', revolver: 'Falta uma bala, e o cartucho está ao lado.' };
// r é a resposta do Vasculhar: { crime, arma, papel, pegadas }
export function pistasDe(lugar, r) {
  const c = COMODO[lugar], L = [], solta = (id, foto, nome, texto, p, extra) => L.push({ id, foto, nome, texto, p, t: TAMANHO[foto], ...extra });
  if (r.crime) { solta('sangue', 'sangue', 'Mancha de sangue', 'Otávio caiu aqui. O crime foi neste lugar.', [...c.sangue, .02], { deitada: true }); solta('relogio', 'relogio', 'Relógio de Otávio', `Parou às ${RELOGIO(r.crime)}, a hora do crime.`, c.relogio, { deitada: true, crime: r.crime }); }
  if (r.arma) r.arma === 'remo' ? solta('arma', 'remo', ARMA.remo, 'Esta é a arma do crime. ' + DA_ARMA.remo, [c.remo[0], c.remo[1], .03], { deitada: true, giro: c.remo[2] }) : solta('arma', r.arma, ARMA[r.arma], 'Esta é a arma do crime. ' + DA_ARMA[r.arma], c.arma, {});
  if (r.papel) solta('papel', 'papel', 'Papel rasgado', `Fala em ${r.papel.map(m => MOTIVO[m][0].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1')}. O motivo certo está nas duas metades.`, c.papel, { deitada: true, papel: r.papel });
  if (r.pegadas) { const [a, b] = c.pegadas; solta('pegadas', 'pegadas', 'Pegadas', 'Alguém tentou apagar. O culpado passou por aqui depois do crime.', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .015], { deitada: true, giro: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - 90 }); }
  return L;
}
// a foto da pista em alta resolução. O relógio ganha os ponteiros na hora certa e o papel ganha a letra de quem escreveu
export async function fotoDaPista(p) {
  const i = await img(`img/pista-${p.foto}.webp`); if (!p.crime && !p.papel) return i;
  const t = document.createElement('canvas'), W = t.width = i.naturalWidth, H = t.height = i.naturalHeight, c = t.getContext('2d'); c.drawImage(i, 0, 0);
  if (p.crime) {
    const cx = W * .5, cy = H * .612, R = W * .36, min = 52 + p.crime, ponteiro = (ang, comp, larg) => { c.save(); c.translate(cx, cy); c.rotate(ang); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10; c.shadowOffsetX = 5; c.shadowOffsetY = 7; c.fillStyle = '#1b1714'; c.beginPath(); c.moveTo(-larg / 2, R * .16); c.lineTo(-larg / 2, -comp * .8); c.lineTo(0, -comp); c.lineTo(larg / 2, -comp * .8); c.lineTo(larg / 2, R * .16); c.fill(); c.restore(); };
    ponteiro((11 + min / 60) / 12 * 2 * Math.PI, R * .6, W * .026); ponteiro(min / 60 * 2 * Math.PI, R * .93, W * .017);
    c.fillStyle = '#8a6a35'; c.beginPath(); c.arc(cx, cy, W * .022, 0, 7); c.fill();
  } else {
    c.save(); c.translate(W * .1, H * .2); c.rotate(-.035); c.fillStyle = 'rgba(30,24,46,.9)'; c.textBaseline = 'alphabetic';
    const letra = n => `italic ${Math.round(W * n)}px "Segoe Script","Bradley Hand","Dancing Script",cursive`; c.font = letra(.078); c.fillText('Otávio, isto é por', 0, 0, W * .72);
    p.papel.forEach((m, k) => { c.font = letra(.125); c.fillText(MOTIVO[m][0].toLowerCase(), W * (.05 + .035 * (k % 2)), H * (.17 + .165 * k), W * .66); });
    c.fillStyle = 'rgba(30,24,46,.75)'; c.fillRect(W * .02, H * .57, W * .5, W * .006); c.restore();
  }
  return t;
}
