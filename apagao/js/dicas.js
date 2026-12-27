// As dicas do treino. Raciocina só com o que o jogador já descobriu (a visão dele), nunca com o segredo do caso.
import * as M from './motor.js';
import { PESSOA, ARMA, MOTIVO, LUGAR, RELOGIO } from './textos.js';

export function pensar(v) {
  const k = { lugar: null, minuto: null, arma: null, motivos: M.MOTIVOS.slice(), dep: {}, passou: [], papeis: 0, ouviu: {} };
  for (const a of v.acoes) {
    if (a.tipo === 'vasculhar') { if (a.r.crime) { k.lugar = a.lugar; k.minuto = a.r.crime; } if (a.r.arma) k.arma = a.r.arma; if (a.r.papel) { k.papeis++; k.motivos = k.motivos.filter(m => a.r.papel.includes(m)); } }
    if (a.tipo === 'interrogar') { (k.dep[a.minuto] ||= {})[a.quem] = a.r; if (a.r.ouviu) k.ouviu[a.r.ouviu] ||= a.quem; }
    if (a.tipo === 'escutar') for (const m of a.r.minutos) k.passou.push([m, a.lugar]);
  }
  k.suspeitos = M.SUSPEITOS.filter(x => !porque(k, x));
  return k;
}
// '' se x ainda pode ser o culpado; senão, o que o inocenta
function porque(k, x) {
  for (const m in k.dep) {
    const d = k.dep[m], mentiraAqui = +m === k.minuto || (!k.minuto && M.MINUTOS_CRIME.includes(+m));
    if (d[x]) { const p = k.passou.filter(q => q[0] === +m); if (p.length && !mentiraAqui && p[0][1] !== d[x].lugar) return 'lugar'; }
    for (const o in d) if (o !== x) {
      if (d[o].viu.includes(x)) { if (+m === k.minuto) return 'visto'; const p = k.passou.find(q => q[0] === +m); if (p && p[1] !== d[o].lugar) return 'visto'; }
      for (const o2 in d) if (o2 !== x && o2 !== o && (d[o].lugar === d[o2].lugar) !== d[o].viu.includes(o2)) return 'dupla';   // dois inocentes não se contradizem
    }
  }
  return '';
}
export function caminho(de, alvos) {
  const fila = [[de]], visto = new Set([de]);
  while (fila.length) { const p = fila.shift(), u = p[p.length - 1]; if (alvos.includes(u)) return p; for (const w of M.PASSAGENS[u]) if (!visto.has(w)) { visto.add(w); fila.push([...p, w]); } }
}
const junta = l => l.join(', ').replace(/, ([^,]*)$/, ' e $1');
// quem desmente o culpado: alguém que estava no lugar que ele disse e não o viu
function contradicao(k, x) {
  const d = k.dep[k.minuto] || {}; if (!d[x]) return '';
  const o = Object.keys(d).find(s => s !== x && d[s].lugar === d[x].lugar && !d[s].viu.includes(x));
  return o ? `${PESSOA[x][0]} disse que estava ${LUGAR[d[x].lugar][1]}, mas ${PESSOA[o][0]} estava lá e não viu.` : '';
}
// o que já foi descoberto dos 4 itens da acusação
const quadro = k => [['Quem', k.suspeitos.length === 1], ['Arma', !!k.arma], ['Motivo', k.motivos.length === 1], ['Lugar', !!k.lugar]];
export function conselho(v) { const d = proximo(v); if (d) d.falta = quadro(pensar(v)); return d; }
// próximo passo: { texto, acao, botao } com a ação sugerida e o botão que acende na tela
function proximo(v) {
  const k = pensar(v), r = M.regra(v), cheio = v.fichas === r.fichas, feito = (t, l) => v.acoes.some(a => a.tipo === t && a.lugar === l);
  const falta = [!k.lugar && 'o lugar do crime', !k.arma && 'a arma', k.motivos.length > 1 && (k.papeis ? 'a outra metade do papel' : 'o papel do motivo')].filter(Boolean), quem = v.agora && v.agora[v.pos];
  const pronto = !falta.length && k.suspeitos.length === 1;
  const palpite = { culpado: k.suspeitos[0] || M.SUSPEITOS[0], arma: k.arma || M.ARMAS[0], motivo: k.motivos[0], lugar: k.lugar || M.LUGARES.find(l => l !== 'sala' && !feito('vasculhar', l)) || 'cozinha' };
  const itens = `${PESSOA[palpite.culpado][0]}, ${ARMA[palpite.arma].toLowerCase()}, ${MOTIVO[palpite.motivo][0].toLowerCase()} e ${LUGAR[palpite.lugar][0].toLowerCase()}`;
  const acusar = t => ({ texto: t, acao: { tipo: 'acusar', ...palpite }, botao: 'acusar', itens });
  const fechar = t => ({ texto: t, acao: { tipo: 'fechar' }, botao: 'fechar' });
  if (v.fase === 'final') return acusar(`Pelo que você descobriu, marque ${itens}.`);
  if (v.fase !== 'investigar' || v.confirmou) return null;
  if (!v.acoes.length) return { texto: `Você tem ${r.fichas} fichas por rodada, e cada ação gasta ficha. Você está ${LUGAR[v.pos][1]}. Comece por Vasculhar: gasta 1 ficha e procura sangue, pegadas, arma e papel rasgado.`, acao: { tipo: 'vasculhar' }, botao: 'vasculhar' };
  if (pronto) {
    const c = contradicao(k, palpite.culpado) || `Só ${PESSOA[palpite.culpado][0]} ainda pode ter mentido.`;
    return cheio ? acusar(`${c} Você já tem tudo. Toque em Acusar e marque ${itens}.`) : fechar(`${c} Caso resolvido. Feche a rodada, porque acusar só vale com todas as fichas.`);
  }
  if (!v.fichas) return fechar('Suas fichas acabaram. Toque em Fechar rodada para receber mais.');
  const pergunta = k.minuto && k.suspeitos.length > 1, dep = (k.minuto && k.dep[k.minuto]) || {};
  if (falta.length && !feito('vasculhar', v.pos)) return { texto: `Você está ${LUGAR[v.pos][1]}. Recomendo vasculhar, que gasta 1 ficha. Ainda falta achar ${junta(falta)}.`, acao: { tipo: 'vasculhar' }, botao: 'vasculhar' };
  if (pergunta && !dep[quem]) {
    if (v.fichas >= M.CUSTO.interrogar) return { texto: `O crime foi às ${RELOGIO(k.minuto)}. Interrogue ${PESSOA[quem][0]} sobre essa hora: gasta 2 fichas. Quem mentir é o culpado.`, acao: { tipo: 'interrogar', quem, minuto: k.minuto }, botao: 'interrogar' };
    if (!feito('escutar', v.pos)) return { texto: 'Interrogar gasta 2 fichas e só sobrou 1. Use em Escutar, que mostra a que horas o culpado passou aqui.', acao: { tipo: 'escutar' }, botao: 'escutar' };
    return fechar(`Falta 1 ficha para interrogar ${PESSOA[quem][0]}. Feche a rodada e pergunte na próxima.`);
  }
  const vascular = l => falta.length && !feito('vasculhar', l), ouvir = l => pergunta && !dep[v.agora[l]];
  const alvos = M.LUGARES.filter(l => l !== v.pos && (vascular(l) || ouvir(l)));
  if (!alvos.length) return fechar('Não há mais o que procurar por aqui. Feche a rodada.');
  const perto = caminho(v.pos, alvos), ouvidos = alvos.filter(l => vascular(l) && k.ouviu[l]), com = ouvidos.length && caminho(v.pos, ouvidos);
  const c = com && com.length <= perto.length + 1 ? com : perto, fim = c[c.length - 1], motivo = vascular(fim) ? (k.ouviu[fim] ? `${PESSOA[k.ouviu[fim]][0]} ouviu barulho lá` : 'ainda falta vasculhar lá') : `${PESSOA[v.agora[fim]][0]} está lá e ainda não falou sobre ${RELOGIO(k.minuto)}`;
  return { texto: c.length > 2 ? `Vá ${LUGAR[c[1]][2]}, que é caminho ${LUGAR[fim][2]}: ${motivo}.` : `Você já olhou aqui. Vá ${LUGAR[fim][2]}: ${motivo}.`, acao: { tipo: 'andar', lugar: c[1] }, botao: 'andar' };
}
// o que aprender com a última resposta. Cada lição aparece uma vez por treino.
export function licao(v, dadas) {
  const a = v.acoes[v.acoes.length - 1], acu = v.acusacoes[v.acusacoes.length - 1];
  if (acu && acu.rodada === v.rodada - 1 && !acu.certo && (!a || a.rodada < v.rodada)) return ['errou' + acu.rodada, acu.acertos === undefined ? 'A acusação tinha algo errado. Confira o caderno antes da próxima.' : `Você acertou ${acu.acertos} de 4 itens. Confira o caderno antes da próxima.`];
  if (!a) return null;
  const l = a.tipo === 'vasculhar' ? [a.r.crime && ['crime', 'O relógio parado mostra o lugar e a hora do crime.'], a.r.papel && ['papel', 'O motivo certo está entre esses três e se repete na outra metade.'], a.r.arma && ['arma', 'Essa é a arma do crime. Já é um dos 4 itens da acusação.'], a.r.pegadas && ['pegadas', 'Pegadas mostram que o culpado passou por aqui depois do crime.'], !Object.keys(a.r).length && ['nada', 'Nada aqui também ajuda: é um lugar a menos.']]
    : a.tipo === 'escutar' ? [['escutar', 'Escutar mostra os horários em que o culpado passou por aqui.']]
    : a.tipo === 'interrogar' ? [a.r.ouviu && ['ouviu', 'O barulho que a pessoa ouviu mostra um lugar por onde o culpado passou.'], ['interrogar', 'Abra o Caderno: o Quadro compara o que cada um disse, e em Suspeitas você risca quem é inocente.']] : [];
  return l.filter(Boolean).find(([c]) => !dadas.includes(c)) || null;
}
