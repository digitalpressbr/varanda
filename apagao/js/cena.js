// Um cômodo do casarão: vista de cima, giro de 360 graus, sinais do crime para achar, foto ampliada e pontos marcados.
// Abre por cima do jogo. Na partida mostra só o que o Vasculhar já descobriu; na visita pelo menu, as pistas são de exemplo.
import * as som from './som.js';
import { LUGAR } from './textos.js';
import { COMODO } from './lugares.js';
import { abrirComodo, distancia, naPlanta, pontoPlanta } from './comodo.js';
import { pistasDe, fotoDaPista, pecaDaPista } from './pistas.js';
const $ = id => document.getElementById(id), limpo = t => t.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const NOMES = Object.keys(LUGAR), EXEMPLO = {
  sala: { arma: 'taca', papel: ['divida', 'ciume', 'segredo'], pegadas: true }, cozinha: { crime: 3, arma: 'faca', pegadas: true }, adega: { crime: 4, arma: 'peso', papel: ['heranca', 'inveja', 'divida'] }, estufa: { crime: 5, arma: 'tesoura', pegadas: true },
  relogios: { crime: 4, arma: 'revolver', papel: ['vinganca', 'segredo', 'heranca'] }, revelacao: { crime: 3, arma: 'estatueta', pegadas: true }, garagem: { crime: 4, arma: 'remo', papel: ['ciume', 'vinganca', 'inveja'] }, sotao: { crime: 5, arma: 'revolver', papel: ['segredo', 'divida', 'vinganca'] } };
const url = new URLSearchParams(location.search), pedido = (parent !== window && parent.__cena) || {}, PARTIDA = pedido.partida || '', lugar = PARTIDA ? pedido.lugar : NOMES.includes(url.get('lugar')) ? url.get('lugar') : 'sala';
const M = COMODO[lugar], nome = LUGAR[lugar][0], PISTAS = pistasDe(lugar, PARTIDA ? pedido.r || {} : url.get('tudo') ? { crime: 4, arma: url.get('tudo'), papel: ['heranca', 'inveja', 'divida'], pegadas: true } : EXEMPLO[lugar]), COFRE = PARTIDA ? `apagao.cena.${PARTIDA}.${lugar}` : 'apagao.visita.' + lugar;
const mira = (x, y, z) => ({ lon: Math.atan2(x - M.olho[0], y - M.olho[1]), lat: Math.atan2(z - M.olho[2], Math.hypot(x - M.olho[0], y - M.olho[1])) });
const C = { ...M, lugar, vida: lugar === 'revelacao' ? '' : `img/vida-${lugar}.webp`, foto: `img/giro-${lugar}.webp`, zoom: `img/zoom/${lugar}`, pistas: PISTAS, fotoDaPista, pecaDaPista };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
let E = { achadas: [], alfinetes: [] }; try { E = { ...E, ...JSON.parse(localStorage.getItem(COFRE) || (PARTIDA && lugar === 'sala' && localStorage.getItem('apagao.alfinetes.' + PARTIDA)) || '{}') }; } catch (_) {}
E.achadas = E.achadas.filter(id => PISTAS.some(p => p.id === id));
const guarda = () => { try { localStorage.setItem(COFRE, JSON.stringify(E)); } catch (_) {} };
let dentro = false, marcando = false, comodo = null, ultima = 0, girou = false, tAviso = 0, abrindo = false;
const avisar = t => { const a = $('aviso'); a.textContent = t; a.classList.add('viva'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('viva'), 2600); };
const bt = (t, f, cl = '', x = '') => `<button class="bt ${cl}" data-f="${f}" data-x="${x}">${t}</button>`;
const pista = id => PISTAS.find(p => p.id === id), total = () => E.achadas.length + E.alfinetes.length, tudo = () => E.achadas.length === PISTAS.length;

function desenha() {
  const seta = (f, d, n) => `<button class="redondo" data-f="${f}" aria-label="${n}">${svg(`<path d="${d}"/>`)}</button>`;
  const cab = `<header class="cabeca">${seta('voltar', 'M15 5l-7 7 7 7', 'Voltar ao jogo')}<h1>${nome}</h1>${PARTIDA ? '' : seta('outro', 'M14 6l-6 6 6 6M20 6l-6 6 6 6', 'Cômodo anterior').replace('data-f', 'data-x="-1" data-f') + seta('outro', 'M10 6l6 6-6 6M4 6l6 6-6 6', 'Próximo cômodo').replace('data-f', 'data-x="1" data-f')}</header>`;
  const n = PISTAS.length, achou = !n ? '' : tudo() ? (n === 1 ? 'Você achou o sinal do crime.' : `Você achou os ${n} sinais do crime.`) : `Sinais do crime: você achou ${E.achadas.length} de ${n}.`;
  const dica = marcando ? 'Toque no ponto que você quer marcar.' : tudo() || girou || E.achadas.length ? '' : n ? 'Arraste para girar, use dois dedos para aproximar e toque no que parecer estranho.' : 'Arraste para girar e use dois dedos para aproximar.';
  $('telas').innerHTML = cab + (dentro
    ? `<footer class="pe"><p>${marcando ? dica : `${achou} ${dica}`}</p>${PARTIDA && n && tudo() ? bt('Voltar ao jogo', 'voltar', 'forte so') : ''}<div class="tres">${bt('De cima', 'cima')}${bt(marcando ? 'Cancelar' : 'Marcar', 'marcar', marcando ? 'sim' : '')}${bt(`Achados (${total()})`, 'caderno', PARTIDA && n && tudo() ? '' : 'forte')}</div></footer>`
    : `<footer class="pe deCima"><p>${achou} Toque em um móvel para olhar de perto.</p>${bt('Entrar no cômodo', 'entrar', 'forte')}<div class="marca"><img src="img/digitalpress.png" alt="">Desenvolvido por Digital Press BR</div></footer>`);
  $('cima').classList.toggle('oculto', dentro);
  if (!dentro) {
    const ms = M.moveis.map(([t, x, y, z], k) => ({ t, k, ...pontoPlanta([x, y, z], M) }));
    $('cima').innerHTML = `<div class="folha"><img src="img/cima-${lugar}.webp" alt="${nome}, vista de cima">${ms.map(m => `<button class="ponto" style="left:${Math.max(13, Math.min(87, m.x))}%;top:${m.y}%" data-f="movel" data-x="${m.k}"><span>${m.t}</span></button>`).join('')}${marcas().map(m => { const p = m.pista ? pontoPlanta(m.pista.p, M) : naPlanta(m.lon, m.lat, M), v = ms.find(q => Math.abs(q.x - p.x) < 15 && p.y > q.y - 3 && p.y < q.y + 9); if (v) p.y = v.y - 2.8; return `<button class="alfinete ${m.cl}" style="left:${p.x}%;top:${p.y}%" data-f="${m.f}" data-x="${m.x}" aria-label="${m.rotulo}"><b>${m.sinal}</b></button>`; }).join('')}</div>`;
  }
  $('marcas').innerHTML = !dentro ? '' : marcas().map((m, k) => `<button class="alfinete ${m.cl}" data-k="${k}" data-f="${m.f}" data-x="${m.x}" aria-label="${m.rotulo}"><b>${m.sinal}</b></button>`).join('') + '<div class="brilho oculto"></div>';
}
// o alfinete da pista fica logo acima dela, para não esconder a foto
const marcas = () => [...E.achadas.map(id => { const p = pista(id); return { pista: p, lon: p.lon, lat: p.lat + p.raio * (p.deitada ? .55 : .8), cl: 'achada', sinal: '✓', f: 'verPista', x: id, rotulo: p.nome }; }), ...E.alfinetes.map((a, k) => ({ lon: a.lon, lat: a.lat, cl: '', sinal: k + 1, f: 'verAlfinete', x: k, rotulo: 'Ponto ' + (k + 1) }))];
let falou = 0;
const contar = (o, ja) => { const t = performance.now(); if (parent === window || (!ja && t - falou < 110)) return; falou = t; parent.postMessage({ som: lugar, olhar: o }, location.origin); };
function quadro() {
  if (!dentro) return; { const o = comodo.e; contar({ lon: o.lon * 180 / Math.PI, lat: o.lat * 180 / Math.PI, zoom: o.zoom }); } const m = marcas();
  for (const b of $('marcas').querySelectorAll('.alfinete')) { const p = m[b.dataset.k] && comodo.naTela(m[b.dataset.k].lon, m[b.dataset.k].lat); b.style.visibility = p ? 'visible' : 'hidden'; if (p) b.style.transform = `translate(${p.x}px,${p.y}px)`; }
  const br = $('marcas').querySelector('.brilho'); if (!br) return; let alvo = null;
  if (performance.now() - ultima > 18000 && livre()) for (const p of PISTAS) if (!E.achadas.includes(p.id)) { const t = comodo.naTela(p.lon, p.lat); if (t && t.x > 0 && t.x < innerWidth && t.y > 60 && t.y < innerHeight - 90) { alvo = t; break; } }
  br.classList.toggle('oculto', !alvo); if (alvo) br.style.transform = `translate(${alvo.x}px,${alvo.y}px)`;
}
const livre = () => $('ficha').classList.contains('oculto') && $('ampliada').classList.contains('oculto');
function ficha(html) { const f = $('ficha'); f.innerHTML = html; f.classList.remove('oculto'); }
function fecha() { $('ficha').classList.add('oculto'); $('ampliada').classList.add('oculto'); ultima = Math.max(ultima, performance.now() - 9000); }
const topo = t => `<div class="fecho"><h2>${t}</h2><button class="redondo" data-f="fechar" aria-label="Fechar">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`;

// ---------- foto ampliada ----------
let F2 = null;
async function ampliar(p) {
  $('ficha').classList.add('oculto'); const a = $('ampliada'); a.classList.remove('oculto');
  a.innerHTML = `<div class="palco"></div><div class="conta">${topo(p.nome)}<p>${p.texto}</p>${bt('Continuar', 'fechar', 'forte')}</div>`;
  const f = await fotoDaPista(p).catch(e => { avisar(e.message); return null; }), palco = a.querySelector('.palco'); if (!f || !palco) return;
  const L = f.naturalWidth || f.width, A = f.naturalHeight || f.height, deitar = L < A * .4 && palco.clientWidth > palco.clientHeight; f.className = 'foto'; palco.append(f);
  const w = palco.clientWidth, h = palco.clientHeight, k = deitar ? Math.min(w * .92 / A, h * .8 / L) : Math.min(w * .92 / L, h * .88 / A); f.style.width = L * k + 'px'; f.style.height = A * k + 'px';
  F2 = { f, k, giro: deitar ? 90 : 0, z: 1, x: 0, y: 0, w, h, L, A, max: Math.max(1.6, Math.min(6, 1.25 / (k * devicePixelRatio))) }; poe();
}
const poe = () => { const q = F2, a = q.giro ? [q.A, q.L] : [q.L, q.A], mx = Math.max(0, (a[0] * q.k * q.z - q.w * .7) / 2), my = Math.max(0, (a[1] * q.k * q.z - q.h * .7) / 2); q.x = Math.max(-mx, Math.min(mx, q.x)); q.y = Math.max(-my, Math.min(my, q.y)); q.f.style.transform = `translate(-50%,-50%) translate(${q.x}px,${q.y}px) scale(${q.z}) rotate(${q.giro}deg)`; };
{ const a = $('ampliada'), d = new Map(); let vao = 0, toqueEm = 0, andou = 0;
  const zoom = (z, cx, cy) => { const q = F2, n = Math.max(1, Math.min(q.max, z)), r = a.querySelector('.palco').getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2; q.x = px - (px - q.x) * n / q.z; q.y = py - (py - q.y) * n / q.z; q.z = n; poe(); };
  a.addEventListener('pointerdown', v => { if (!v.target.closest('.palco')) return; d.set(v.pointerId, [v.clientX, v.clientY]); vao = 0; if (d.size === 1) andou = 0; });
  a.addEventListener('pointermove', v => { const p = d.get(v.pointerId); if (!p || !F2) return; const dx = v.clientX - p[0], dy = v.clientY - p[1]; andou += Math.abs(dx) + Math.abs(dy); d.set(v.pointerId, [v.clientX, v.clientY]);
    if (d.size === 2) { const [m, n] = [...d.values()], g = Math.hypot(m[0] - n[0], m[1] - n[1]); if (vao) zoom(F2.z * g / vao, (m[0] + n[0]) / 2, (m[1] + n[1]) / 2); vao = g; } else { F2.x += dx; F2.y += dy; poe(); } });
  const solta = v => { if (!d.delete(v.pointerId)) return; vao = 0; if (v.type === 'pointerup' && andou < 9 && F2) { if (performance.now() - toqueEm < 350) { zoom(F2.z > 1.05 ? 1 : F2.max, v.clientX, v.clientY); toqueEm = 0; } else toqueEm = performance.now(); } };
  a.addEventListener('pointerup', solta); a.addEventListener('pointercancel', solta); a.addEventListener('wheel', v => { v.preventDefault(); if (F2) zoom(F2.z * Math.exp(-v.deltaY * .0015), v.clientX, v.clientY); }, { passive: false });
}

function toque(d) {
  if (!livre()) return fecha(); if (abrindo) return;
  if (marcando) { marcando = false; desenha(); ficha(`${topo('O que você viu aqui?')}<input type="text" id="nota" maxlength="80" placeholder="Escreva sua suspeita" autocomplete="off">${bt('Guardar', 'guardaAlfinete', 'forte')}`); $('ficha').dataset.d = JSON.stringify(d); $('nota').focus(); return; }
  const folga = .035 / comodo.e.zoom, p = PISTAS.map(p => ({ p, d: distancia(d, p) - p.raio * .85 })).filter(x => x.d < folga).sort((a, b) => a.d / a.p.raio - b.d / b.p.raio).map(x => x.p)[0];
  if (!p) { if (!PISTAS.length || tudo()) return; som.clique(); return avisar('Nada por aqui.'); }
  achar(p);
}
function achar(p) {
  comodo.olhar(p.lon, p.lat, Math.max(1.3, Math.min(4, .3 / p.raio))); const nova = !E.achadas.includes(p.id); abrindo = true;
  if (nova) { E.achadas.push(p.id); guarda(); ultima = performance.now(); som.achou(); desenha(); } setTimeout(() => { abrindo = false; if (dentro) ampliar(p); }, nova ? 750 : 350);
}
async function entrar(lon, lat) {
  dentro = true; marcando = false; if (!comodo) $('telas').innerHTML = `<div class="abrindo">Abrindo: ${nome}</div>`;
  try { if (!comodo) { comodo = await abrirComodo($('giro'), C, { toque, ativo: () => dentro && $('ampliada').classList.contains('oculto'), quadro: () => { quadro(); if (!girou && Math.abs(comodo.e.lon - (comodo.ini ?? (comodo.ini = comodo.e.lon))) > .35) { girou = true; if (dentro) desenha(); } } }); trovoada(); } }
  catch (e) { dentro = false; desenha(); return avisar(e.message); }
  ultima = performance.now(); comodo.e.zoom = 1; if (lon !== undefined) { comodo.e.lon = lon - .5; comodo.olhar(lon, lat); } desenha();
}
function trovoada() { setTimeout(() => { if (dentro && !document.hidden && M.janela) { comodo.raio(); setTimeout(() => som.efeito('trovao', .3), 900); } trovoada(); }, 24000 + Math.random() * 30000); }
const F = {
  voltar: () => parent.postMessage('fecharComodo', location.origin), outro: k => { location.replace('comodo.html?lugar=' + NOMES[(NOMES.indexOf(lugar) + +k + NOMES.length) % NOMES.length]); },
  entrar: () => entrar(), cima: () => { dentro = false; contar(null, true); marcando = false; fecha(); desenha(); }, fechar: () => { fecha(); if (dentro) comodo.olhar(comodo.e.lon, comodo.e.lat, Math.min(1.4, comodo.e.zoom)); },
  movel: k => { const [, x, y, z] = M.moveis[k], m = mira(x, y, z); entrar(m.lon, Math.max(-.6, m.lat)); }, marcar: () => { marcando = !marcando; desenha(); },
  verPista: id => ampliar(pista(id)), verAlfinete: k => ficha(`${topo('Ponto ' + (+k + 1))}<p>${limpo(E.alfinetes[k].nota || 'Sem anotação.')}</p>${dentro ? '' : bt('Ver no cômodo', 'irAlfinete', 'forte', k)}${bt('Apagar este ponto', 'apagaAlfinete', 'liso', k)}`),
  guardaAlfinete: () => { const d = JSON.parse($('ficha').dataset.d); E.alfinetes.push({ lon: d.lon, lat: d.lat, nota: $('nota').value.trim() }); guarda(); fecha(); desenha(); avisar('Ponto marcado.'); },
  apagaAlfinete: k => { E.alfinetes.splice(k, 1); guarda(); fecha(); desenha(); }, irAlfinete: k => { fecha(); entrar(E.alfinetes[k].lon, E.alfinetes[k].lat); },
  mostrar: async () => { const p = PISTAS.find(p => !E.achadas.includes(p.id)); fecha(); if (!dentro) await entrar(); if (p && comodo) achar(p); },
  caderno: () => ficha(`${topo('O que você achou aqui')}${total() ? `<div class="itens">${E.achadas.map(id => `<button data-f="verPista" data-x="${id}"><img src="img/pista-${pista(id).grande}.webp" alt=""><span><b>${pista(id).nome}</b><br>${pista(id).texto}</span></button>`).join('')}${E.alfinetes.map((a, k) => `<button data-f="irAlfinete" data-x="${k}"><i>${k + 1}</i><span>${limpo(a.nota || 'Sem anotação.')}</span></button>`).join('')}</div>` : '<p>Ainda não há nada. Toque no que parecer estranho ou use Marcar para anotar um ponto.</p>'}${tudo() ? '' : bt('Mostrar uma pista', 'mostrar')}${PARTIDA || !total() ? '' : bt('Limpar e procurar de novo', 'limpar', 'liso')}${bt('Continuar', 'fechar', 'forte')}`),
  limpar: () => { E = { achadas: [], alfinetes: [] }; guarda(); fecha(); ultima = performance.now(); desenha(); }
};
document.addEventListener('click', v => { const b = v.target.closest('[data-f]'); if (b) { som.acordar(); som.clique(); F[b.dataset.f](b.dataset.x); } });
document.addEventListener('pointerup', () => som.acordar(), { capture: true });
document.addEventListener('visibilitychange', () => som.calar(document.hidden));
document.addEventListener('keydown', v => { if (v.key === 'Enter' && v.target.id === 'nota') F.guardaAlfinete(); else if (v.key === 'Escape') livre() ? F.voltar() : fecha(); else if (dentro && comodo && livre()) { const s = { ArrowLeft: [-25, 0], ArrowRight: [25, 0], ArrowUp: [0, 14], ArrowDown: [0, -14] }[v.key]; if (s) comodo.girar(...s); } });
document.title = nome + ' | O Apagão da Meia-Noite'; if (parent !== window) parent.postMessage({ som: lugar }, location.origin);
// a pista ainda sem direção calculada (vista de cima aberta primeiro) usa o ponto do chão
for (const p of PISTAS) { const m = mira(...p.p); p.lon = m.lon; p.lat = m.lat; p.raio = .1; }
desenha(); if (pedido.buscar && !tudo()) entrar(); window.__teste = () => ({ comodo, E, PISTAS, M, lugar });
