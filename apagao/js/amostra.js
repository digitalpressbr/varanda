// Sala: vista de cima, giro de 360 graus, pistas escondidas e alfinetes. Aberta sozinha ou pelo menu, tem 3 pistas de exemplo; aberta na partida, só a vista e os alfinetes.
import * as som from './som.js';
import { abrirComodo, distancia, naPlanta, pontoPlanta } from './comodo.js';
const $ = id => document.getElementById(id), G = Math.PI / 180, limpo = t => t.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const M = { sala: [8, 6, 3.1], olho: [4, 2.95, 1.5], altura: 13.6, lente: 50, sensor: 36 };
const url = new URLSearchParams(location.search), DENTRO = url.has('dentro'), PARTIDA = (url.get('partida') || '').replace(/[^A-Z0-9]/gi, ''), COFRE = PARTIDA ? 'apagao.alfinetes.' + PARTIDA : 'apagao.amostra';
const PISTAS = PARTIDA ? [] : [
  { id: 'relogio', nome: 'Relógio de bolso', texto: 'Parou no meio do apagão. Alguém o deixou cair na pressa.', img: 'img/pista-relogio.webp', lon: 50.4, lat: -20.4, tam: 3.6, topo: 1.7, sombra: 'rgba(16,9,8,.5)', chao: .42, p3: [6.1, 4.75, .5] },
  { id: 'estatueta', nome: 'Estatueta de bronze', texto: 'Tem uma mancha escura na base. Pode ser a arma do crime.', img: 'img/pista-estatueta.webp', lon: -150.2, lat: -7.3, tam: 3, topo: 2.6, sombra: 'rgba(20,11,6,.42)', p3: [2.4, .2, 1.1] },
  { id: 'papel', nome: 'Papel rasgado', texto: 'É metade de uma carta. Dá para ler só um pedaço: uma dívida antiga.', img: 'img/pista-papel.webp', lon: -83.6, lat: -25.4, tam: 5.4, topo: 1.1, achata: .62, sombra: 'rgba(18,10,6,.55)', p3: [.77, 3.27, 0] }];
const MOVEIS = [['Sofá', 4, 24, -91, -16], ['Estante', 19, 46, -158, -5], ['TV', 74, 50, 1, -8], ['Poltrona', 69, 65, 50, -18], ['Lareira', 49, 78, 90, -10], ['Aparador', 24, 73, 128, -8], ['Mesinha', 49, 34.5, -92, -30]]; MOVEIS[0][1] = 48;
const C = { foto: 'img/giro-sala.webp', inicio: 1, pistas: PISTAS, tv: { lon: 1.2, lat: -12.9, w: 6.2, h: 4.8 }, janela: { lon: 0, lat: 5, w: 52, h: 22 },
  luzes: [{ tipo: 'abajur', lon: -118, lat: -6, raio: 24, cor: [1, .8, .5] }, { tipo: 'fogo', lon: 90.5, lat: -17, raio: 20, cor: [1, .75, .4] }, { tipo: 'fogo', lon: 90, lat: -30, raio: 16, cor: [1, .7, .35] }, { tipo: 'tv', lon: 1.2, lat: -14, raio: 22, cor: [.6, .85, 1.1] }] };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
let E = { achadas: [], alfinetes: [] }; try { E = { ...E, ...JSON.parse(localStorage.getItem(COFRE) || '{}') }; } catch (_) {}
const guarda = () => { try { localStorage.setItem(COFRE, JSON.stringify(E)); } catch (_) {} };
let dentro = false, marcando = false, comodo = null, ultima = 0, girou = false, tAviso = 0;
const avisar = t => { const a = $('aviso'); a.textContent = t; a.classList.add('viva'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('viva'), 2600); };
const bt = (t, f, cl = '', x = '') => `<button class="bt ${cl}" data-f="${f}" data-x="${x}">${t}</button>`;
const pista = id => PISTAS.find(p => p.id === id);
const total = () => E.achadas.length + E.alfinetes.length;

function desenha() {
  const cab = `<header class="cabeca">${DENTRO ? '<button class="redondo" data-f="voltar" aria-label="Voltar ao jogo">' : '<a class="redondo" href="../index.html" aria-label="Voltar aos jogos">'}${svg('<path d="M15 5l-7 7 7 7"/>')}${DENTRO ? '</button>' : '</a>'}<h1>Sala</h1><button${DENTRO ? ' hidden' : ''} class="redondo" data-f="som" aria-label="${som.ligado ? 'Desligar' : 'Ligar'} o som">${svg('<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z' + (som.ligado ? 'M15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>' : 'M16 10l4 4M20 10l-4 4"/>'))}</button></header>`;
  const achou = PARTIDA ? '' : E.achadas.length === 3 ? 'Você achou as 3 pistas.' : `Há 3 pistas escondidas. Você achou ${E.achadas.length}.`;
  $('telas').innerHTML = cab + (dentro
    ? `<footer class="pe"><p>${marcando ? 'Toque no ponto que você quer marcar.' : girou ? '' : PARTIDA ? 'Arraste para girar. Use Marcar para anotar um ponto.' : 'Arraste para girar. Toque no que parecer estranho.'}</p><div class="tres">${bt('Ver de cima', 'cima')}${bt(marcando ? 'Cancelar' : 'Marcar', 'marcar', marcando ? 'sim' : '')}${bt(`${PARTIDA ? 'Marcados' : 'Caderno'} (${total()})`, 'caderno', 'forte')}</div></footer>`
    : `<footer class="pe deCima"><p>${achou} Toque em um móvel para olhar de perto.</p>${bt('Entrar na sala', 'entrar', 'forte')}<div class="marca"><img src="img/digitalpress.png" alt="">Desenvolvido por Digital Press BR</div></footer>`);
  $('cima').classList.toggle('oculto', dentro);
  if (!dentro) $('cima').innerHTML = `<div class="folha"><img src="img/cima-sala.webp" alt="A sala vista de cima">${MOVEIS.map(([n, x, y], k) => `<button class="ponto" style="left:${x}%;top:${y}%" data-f="movel" data-x="${k}"><span>${n}</span></button>`).join('')}${marcas().map(m => { const p = m.pista ? pontoPlanta(m.pista.p3, M) : naPlanta(m.lon, m.lat, M), n = MOVEIS.find(v => Math.abs(v[1] - p.x) < 15 && p.y > v[2] - 3 && p.y < v[2] + 9); if (n) p.y = n[2] - 2.8; return `<button class="alfinete ${m.cl}" style="left:${p.x}%;top:${p.y}%" data-f="${m.f}" data-x="${m.x}" aria-label="${m.rotulo}"><b>${m.sinal}</b></button>`; }).join('')}</div>`;
  $('marcas').innerHTML = !dentro ? '' : marcas().map((m, k) => `<button class="alfinete ${m.cl}" data-k="${k}" data-f="${m.f}" data-x="${m.x}" aria-label="${m.rotulo}"><b>${m.sinal}</b></button>`).join('') + '<div class="brilho oculto"></div>';
}
const marcas = () => [...E.achadas.map(id => { const p = pista(id); return { pista: p, lon: p.lon * G, lat: (p.lat + p.topo) * G, cl: 'achada', sinal: '✓', f: 'verPista', x: id, rotulo: p.nome }; }), ...E.alfinetes.map((a, k) => ({ lon: a.lon, lat: a.lat, cl: '', sinal: k + 1, f: 'verAlfinete', x: k, rotulo: 'Alfinete ' + (k + 1) }))];
// alfinetes acompanham o giro
function quadro() {
  if (!dentro) return; const m = marcas();
  for (const b of $('marcas').querySelectorAll('.alfinete')) { const p = m[b.dataset.k] && comodo.naTela(m[b.dataset.k].lon, m[b.dataset.k].lat); b.style.visibility = p ? 'visible' : 'hidden'; if (p) b.style.transform = `translate(${p.x}px,${p.y}px)`; }
  const br = $('marcas').querySelector('.brilho'); if (!br) return; let alvo = null;
  if (performance.now() - ultima > 25000 && $('ficha').classList.contains('oculto')) for (const p of PISTAS) if (!E.achadas.includes(p.id)) { const t = comodo.naTela(p.lon * G, p.lat * G); if (t && t.x > 0 && t.x < innerWidth && t.y > 60 && t.y < innerHeight - 90) { alvo = t; break; } }
  br.classList.toggle('oculto', !alvo); if (alvo) br.style.transform = `translate(${alvo.x}px,${alvo.y}px)`;
}
function ficha(html) { const f = $('ficha'); f.innerHTML = html; f.classList.remove('oculto'); som.leitura(.25); }
function fecha() { $('ficha').classList.add('oculto'); som.leitura(1); }
const topo = t => `<div class="fecho"><h2>${t}</h2><button class="redondo" data-f="fechar" aria-label="Fechar">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`;
function mostraPista(p, nova) { ficha(`${topo(p.nome)}<img class="prova" src="${p.img}" alt=""><p>${p.texto}</p>${nova ? '<p>Já está no seu caderno.</p>' : ''}${bt(E.achadas.length === 3 && nova ? 'Ver o caderno' : 'Continuar', E.achadas.length === 3 && nova ? 'caderno' : 'fechar', 'forte')}`); }
function toque(d) {
  if (!$('ficha').classList.contains('oculto')) return fecha();
  if (marcando) { marcando = false; desenha(); ficha(`${topo('O que você viu aqui?')}<input type="text" id="nota" maxlength="80" placeholder="Escreva sua suspeita" autocomplete="off">${bt(PARTIDA ? 'Guardar' : 'Guardar no caderno', 'guardaAlfinete', 'forte')}`); $('ficha').dataset.d = JSON.stringify(d); $('nota').focus(); return; }
  const folga = Math.max(0, 2.2 - 0) / comodo.e.zoom, p = PISTAS.find(p => distancia(d, { lon: p.lon * G, lat: p.lat * G }) < (p.tam * .62 + folga) * G);
  if (!p) { if (PARTIDA) return; som.clique(); return avisar('Nada por aqui.'); }
  comodo.olhar(p.lon * G, (p.lat - 6) * G, 2.2); if (E.achadas.includes(p.id)) return mostraPista(p);
  E.achadas.push(p.id); guarda(); ultima = performance.now(); som.achou(); desenha(); setTimeout(() => mostraPista(p, true), 700);
}
async function entrar(lon, lat) {
  dentro = true; marcando = false; if (!comodo) $('telas').innerHTML = '<div class="abrindo">Abrindo a sala</div>';
  try { if (!comodo) { comodo = await abrirComodo($('giro'), C, { toque, ativo: () => dentro, quadro: () => { quadro(); if (!girou && Math.abs(comodo.e.lon - (comodo.ini ?? (comodo.ini = comodo.e.lon))) > .35) { girou = true; if (dentro) desenha(); } } }); trovoada(); } }
  catch (e) { dentro = false; desenha(); return avisar(e.message); }
  ultima = performance.now(); comodo.e.zoom = 1; if (lon !== undefined) { comodo.e.lon = lon - .5; comodo.olhar(lon, lat); } desenha();
}
function trovoada() { setTimeout(() => { if (dentro && !document.hidden) { comodo.raio(); setTimeout(() => som.efeito('trovao', .4), 900); } trovoada(); }, 22000 + Math.random() * 30000); }
const F = {
  voltar: () => parent.postMessage('fecharComodo', location.origin),
  som: () => { som.alternar(); desenha(); }, entrar: () => entrar(), cima: () => { dentro = false; marcando = false; fecha(); desenha(); }, fechar: fecha,
  movel: k => entrar(MOVEIS[k][3] * G, MOVEIS[k][4] * G), marcar: () => { marcando = !marcando; desenha(); },
  verPista: id => mostraPista(pista(id)), verAlfinete: k => ficha(`${topo('Alfinete ' + (+k + 1))}<p>${limpo(E.alfinetes[k].nota || 'Sem anotação.')}</p>${dentro ? '' : bt('Ver na sala', 'irAlfinete', 'forte', k)}${bt('Apagar este alfinete', 'apagaAlfinete', 'liso', k)}`),
  guardaAlfinete: () => { const d = JSON.parse($('ficha').dataset.d); E.alfinetes.push({ lon: d.lon, lat: d.lat, nota: $('nota').value.trim() }); guarda(); fecha(); desenha(); avisar(PARTIDA ? 'Ponto marcado.' : 'Marcado no caderno.'); },
  apagaAlfinete: k => { E.alfinetes.splice(k, 1); guarda(); fecha(); desenha(); },
  irAlfinete: k => { fecha(); entrar(E.alfinetes[k].lon, E.alfinetes[k].lat); }, irPista: id => { fecha(); entrar(pista(id).lon * G, pista(id).lat * G); },
  caderno: () => ficha(`${topo(PARTIDA ? 'Pontos marcados' : 'Caderno')}${total() ? `<div class="itens">${E.achadas.map(id => `<button data-f="irPista" data-x="${id}"><img src="${pista(id).img}" alt=""><span><b>${pista(id).nome}</b><br>${pista(id).texto}</span></button>`).join('')}${E.alfinetes.map((a, k) => `<button data-f="irAlfinete" data-x="${k}"><i>${k + 1}</i><span>${limpo(a.nota || 'Sem anotação.')}</span></button>`).join('')}</div>` : `<p>Ainda não há nada anotado. ${PARTIDA ? 'Toque em Marcar para anotar um ponto da sala.' : 'As pistas que você achar entram aqui sozinhas.'}</p>`}${total() ? bt(PARTIDA ? 'Apagar os alfinetes' : 'Limpar e procurar de novo', 'limpar', 'liso') : ''}${bt('Continuar', 'fechar', 'forte')}`),
  limpar: () => { E = { achadas: [], alfinetes: [] }; guarda(); fecha(); ultima = performance.now(); desenha(); }
};
document.addEventListener('click', v => { const b = v.target.closest('[data-f]'); if (b) { if (b.dataset.f !== 'som') som.clique(); F[b.dataset.f](b.dataset.x); } });
document.addEventListener('pointerup', () => { som.acordar(); if (!DENTRO) som.quandoTocar(() => som.ambiente('sala')); }, { capture: true });
document.addEventListener('visibilitychange', () => som.calar(document.hidden));
document.addEventListener('keydown', v => { if (v.key === 'Enter' && v.target.id === 'nota') F.guardaAlfinete(); else if (v.key === 'Escape') fecha(); else if (dentro && comodo && v.target.id !== 'nota') { const s = { ArrowLeft: [-25, 0], ArrowRight: [25, 0], ArrowUp: [0, 14], ArrowDown: [0, -14] }[v.key]; if (s) comodo.girar(...s); } });
desenha(); window.__sala = () => ({ comodo, E, PISTAS });
