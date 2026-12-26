// Telas do jogo. As regras estão em motor.js; aqui só aparece aceso o que elas permitem.
import * as M from './motor.js';
import { PESSOA, ARMA, MOTIVO, LUGAR, PLANTA, HORA, RELOGIO } from './textos.js';
import * as rede from './rede.js';
import * as som from './som.js';
import * as cenario from './cenario.js';
import * as final from './final.js';
import * as atualizar from './atualizar.js';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('apagao.' + k)) ?? d; } catch (e) { return d; } };
const gravar = (k, v) => localStorage.setItem('apagao.' + k, JSON.stringify(v));
const CURTO = { sala: 'Sala', cozinha: 'Cozinha', adega: 'Adega', estufa: 'Estufa', relogios: 'Relógios', revelacao: 'Revelação', garagem: 'Garagem', sotao: 'Sótão' };
const minusc = t => t[0].toLowerCase() + t.slice(1);

let V = null, versao = 0, tela = 'menu', ocupado = false, fala = null, semRede = false;
let perfil = ler('perfil', { nome: '', detetive: '' }), modo = 'criar', codigo = '';
let R = null, passo = 0;                       // crime que está sendo armado
let painel = null, aba = 'pistas', acus = {};
let marcas = {};

// figuras pequenas ficam na memória do celular, para trocar de tela sem piscar
const naMemoria = {}, seguras = [];
const src = n => naMemoria[n] || `img/${n}.webp`;
const carga = Promise.all([...M.SUSPEITOS, ...M.DETETIVES].map(x => 'rosto-' + x).concat(M.ARMAS.map(x => 'arma-' + x), M.LUGARES.map(x => 'mini-' + x)).map(async n => {
  try { const r = await fetch(`img/${n}.webp`); if (!r.ok) return; const i = new Image(); i.src = URL.createObjectURL(await r.blob()); await i.decode(); seguras.push(i); naMemoria[n] = i.src; } catch (e) {}
}));

// ---------- peças ----------
const icone = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  volta: icone('<path d="M15 5l-7 7 7 7"/>'), menu: icone('<path d="M4 7h16M4 12h16M4 17h16"/>'), fecha: icone('<path d="M6 6l12 12M18 6L6 18"/>'),
  som: () => som.ligado ? icone('<path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>') : icone('<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 10l4 4M20 10l-4 4"/>'),
};
const bt = (txt, f, x = '', cl = '') => `<button class="bt ${cl}" data-f="${f}" data-x="${esc(x)}">${txt}</button>`;
const redondo = (ic, f, nome) => `<button class="redondo" data-f="${f}" aria-label="${nome}">${ic}</button>`;
const topo = (t, volta, extra = '') => `<div class="topo">${volta ? redondo(I.volta, volta, 'Voltar') : ''}<h2>${t}</h2>${extra}</div>`;
const ficha = (tipo, id, f, cl = '') => {
  const [img, nome, sub] = tipo === 'culpado' || tipo === 'detetive' ? [`rosto-${id}`, ...PESSOA[id]] : tipo === 'arma' ? [`arma-${id}`, ARMA[id]] : tipo === 'lugar' ? [`mini-${id}`, LUGAR[id][0]] : ['', ...MOTIVO[id]];
  return `<button class="ficha ${tipo} ${cl}" data-f="${f}" data-x="${tipo}:${id}">${img ? `<img src="${src(img)}" decoding="sync" alt="">` : ''}<span>${nome}${sub && tipo !== 'detetive' ? `<small>${sub}</small>` : ''}</span></button>`;
};
const LISTA = { culpado: M.SUSPEITOS, arma: M.ARMAS, motivo: M.MOTIVOS, lugar: M.LUGARES };
const grade = (tipo, f, cl) => `<div class="grade ${tipo === 'motivo' ? 'larga' : ''}">${LISTA[tipo].map(id => ficha(tipo, id, f, cl(id))).join('')}</div>`;
// planta do casarão: no(l) devolve { cl, selo, cara }
function planta(f, no, trilha = []) {
  const feitas = new Set(trilha.slice(1).map((l, i) => [l, trilha[i]].sort().join()));
  const linhas = M.LUGARES.flatMap(a => M.PASSAGENS[a].filter(b => a < b).map(b => `<line class="${feitas.has([a, b].sort().join()) ? 'feito' : ''}" x1="${PLANTA[a][0]}" y1="${PLANTA[a][1]}" x2="${PLANTA[b][0]}" y2="${PLANTA[b][1]}"/>`)).join('');
  return `<div class="planta"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${linhas}</svg>${M.LUGARES.map(l => { const n = no(l); return `<button class="no ${n.cl || ''}" style="left:${PLANTA[l][0]}%;top:${PLANTA[l][1]}%" data-f="${f}" data-x="${l}"><img src="${src('mini-' + l)}" decoding="sync" alt=""><span>${LUGAR[l][0]}</span>${n.selo ? `<i>${n.selo}</i>` : ''}${n.cara ? `<img class="cara" src="${src('rosto-' + n.cara)}" decoding="sync" alt="${PESSOA[n.cara][0]}">` : ''}</button>`; }).join('')}</div>`;
}
let tAviso = 0;
function avisar(t, ms = 3200) { const a = $('aviso'); a.textContent = t; a.classList.add('viva'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('viva'), ms); }
const negar = t => { som.negado(); avisar(t); };
const marca = '<div class="marca"><img src="img/digitalpress.png" alt="">Desenvolvido por Digital Press BR</div>';

// ---------- telas ----------
const T = {
  menu() {
    cenario.fundo('casa'); som.ambiente('chuva'); som.tema(.28);
    const g = rede.guardada(), novo = !ler('conhece', false);
    const titulo = '<div class="titulo"><h1>O Apagão da Meia-Noite</h1><p>A luz caiu por 7 minutos. Quando voltou, Otávio Bragança estava morto.</p><p class="ouvir">Toque na tela para ouvir a tempestade</p></div><div class="estica"></div>';
    if (novo) return `${titulo}<div>${bt('Sou novo', 'souNovo', '', 'forte')}${bt('Já joguei', 'jaJoguei')}</div>${marca}`;
    return `${titulo}<div class="menuBts">${g ? bt(g.treino ? 'Voltar ao treino' : `Voltar à partida ${g.codigo}`, 'retomar', '', 'forte') : ''}${bt('Criar partida', 'quem', 'criar', g ? '' : 'forte')}${bt('Entrar com código', 'quem', 'entrar')}${bt('Treinar sozinho', 'quem', 'treino')}${bt('Como jogar', 'regras')}</div>
      <div class="duplo">${bt('Outros jogos', 'sair', '', 'liso')}${bt('Atualizar', 'atualizar', '', 'liso')}</div>${marca}`;
  },
  quem() {
    cenario.fundo('casa', null, true);
    return `${topo({ criar: 'Criar partida', entrar: 'Entrar na partida', treino: 'Treinar sozinho' }[modo], 'menu')}
      ${modo === 'entrar' ? `<div><p class="dica">Código da partida</p><input type="text" class="codigo" id="codigo" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(codigo)}" placeholder="ABCD"></div>` : ''}
      <div><p class="dica">Seu nome</p><input type="text" id="nome" maxlength="14" autocomplete="off" value="${esc(perfil.nome)}" placeholder="Escreva seu nome"></div>
      <div><p class="dica">Seu detetive</p><div class="grade larga">${M.DETETIVES.map(d => ficha('detetive', d, 'detetive', perfil.detetive === d ? 'sim' : '')).join('')}</div></div>
      <div class="estica"></div>${bt({ criar: 'Criar', entrar: 'Entrar', treino: 'Começar' }[modo], 'comecar', '', 'forte')}`;
  },
  regras() {
    cenario.fundo('casa', null, true);
    return `${topo('Como jogar', 'voltarRegras')}<div class="regras">
      <h3>1. Arme um crime</h3><p>Escolha culpado, arma e motivo. Depois monte por onde o culpado andou nos 7 minutos de escuridão. Seu rival vai tentar descobrir.</p>
      <h3>2. Investigue o crime do rival</h3><p>Você tem 3 fichas por rodada. Andar, vasculhar e escutar gastam 1. Interrogar gasta 2.</p>
      <p><b>Vasculhar</b> acha a arma, o lugar do crime e as metades do papel. O motivo certo aparece nas duas metades.</p>
      <p><b>Escutar</b> mostra em que minutos o culpado passou por ali.</p>
      <p><b>Interrogar</b> diz onde a pessoa estava e quem ela viu. Só o culpado mente, e só sobre o minuto do crime.</p>
      <h3>3. Acuse</h3><p>Diga quem, com quê, por quê e onde. A acusação usa a rodada inteira. Quem errar duas vezes perde.</p>
      <h3>4. Vença</h3><p>Ganha quem desvendar primeiro. Se os dois acertarem na mesma rodada, ganha quem gastou menos fichas. Depois da rodada 12 amanhece, e cada um faz a última acusação.</p></div>`;
  },
  espera() {
    cenario.fundo('casa', null, true);
    return `${topo('Chame seu rival', 'menu')}<div class="estica"></div><div><p class="dica">Código da partida</p><div class="codigao serifa">${V.codigo}</div>
      <p class="dica">Seu rival entra com este código ou abre o link no outro celular.</p>${bt('Mandar o link', 'mandar', '', 'forte')}<p class="passo">Esperando o rival entrar...</p></div><div class="estica"></div>`;
  },
  armar() { cenario.fundo('casa', null, true); som.ambiente('sotao'); som.tema(.45); return telaArmar(); },
  esperaCrime() {
    cenario.fundo('casa', null, true);
    return `${topo('Seu crime está armado', null, redondo(I.menu, 'opcoes', 'Opções'))}<div class="estica"></div><div><div class="contra"><div><img src="${src('rosto-' + V.detetive)}" decoding="sync" alt=""><b>${esc(V.nome)}</b>Pronto</div><div><img src="${src('rosto-' + V.rival.detetive)}" decoding="sync" alt=""><b>${esc(V.rival.nome)}</b>Armando o crime</div></div><p class="passo">A investigação começa quando os dois terminarem.</p></div><div class="estica"></div>`;
  },
  investigar() { return telaInvestigar(); },
  final() {
    cenario.fundo('sala', null, true); som.ambiente('sala');
    if (V.final) return `${topo('Acusação enviada')}<div class="estica"></div><p class="dica">Esperando ${esc(V.rival.nome)} fazer a última acusação.</p><div class="estica"></div>`;
    return `${topo('Amanheceu', null, redondo(I.menu, 'opcoes', 'Opções'))}<p class="dica">Faça sua última acusação. Ganha quem acertar mais itens.</p>${bt('Abrir o caderno', 'abrir', 'caderno')}${formAcusar('Enviar acusação')}`;
  },
  fim() {
    const f = V.fim, ganhei = f.vencedor === V.eu, rv = V.rival ? esc(V.rival.nome) : '', pr = f.presos;
    cenario.fundo(pr[0] || pr[1] ? 'casa' : 'fuga', null, true); som.ambiente('estufa'); som.tema(.35);
    const t = f.como === 'desistiu' ? (ganhei ? `${rv} desistiu` : 'Você desistiu') : f.vencedor < 0 ? 'Empate' : ganhei ? 'Você venceu' : `${rv} venceu`;
    const eu = V.eu, ele = 1 - eu;
    const porque = f.como === 'desistiu' ? '' : f.como === 'resolveu' ? (pr[0] && pr[1] ? `Os dois desvendaram na mesma rodada. Você gastou ${f.gastas[eu]} fichas e ${rv} gastou ${f.gastas[ele]}.` : ganhei ? 'Você desvendou o crime primeiro.' : `${rv} desvendou o seu crime primeiro.`)
      : f.como === 'errou' ? (f.vencedor < 0 ? 'Os dois erraram as duas acusações.' : ganhei ? `${rv} errou as duas acusações.` : 'Você errou as duas acusações.')
      : `Na última acusação você acertou ${f.certos[eu]} de 4 e ${rv} acertou ${f.certos[ele]}.`;
    const p = ler('placar', {})[V.rival ? V.rival.nome.toLowerCase() : ''];
    const so = rede.treino(), tt = so ? (pr[eu] ? 'Você desvendou o crime' : 'O culpado escapou') : t, pq = so ? (f.como === 'amanheceu' ? `Na última acusação você acertou ${f.certos[eu]} de 4.` : f.como === 'errou' ? 'Você errou as duas acusações.' : pr[eu] ? `Você resolveu na rodada ${V.rodada} e gastou ${f.gastas[eu]} fichas.` : '') : porque;
    return `<div class="titulo"><h1>${tt}</h1>${pq ? `<p>${pq}</p>` : ''}${p && !rede.treino() ? `<p>Placar: ${esc(V.nome)} ${p[0]}, ${rv} ${p[1]}.</p>` : ''}</div><div class="estica"></div>
      ${f.casoRival ? `<div><h3>O crime que você investigou</h3>${resumo(f.casoRival)}</div>` : ''}${V.meuCrime && !rede.treino() ? `<div><h3>O crime que você armou</h3>${resumo(V.meuCrime)}</div>` : ''}
      <div>${V.rival && f.como !== 'desistiu' ? bt('Ver a cena de novo', 'cena') : ''}${bt('Jogar outra', 'outra', '', 'forte')}${bt('Menu', 'encerrar', '', 'liso')}</div>`;
  },
};
const resumo = c => `<div class="resumo">${[['Culpado', PESSOA[c.culpado][0]], ['Arma', ARMA[c.arma]], ['Motivo', MOTIVO[c.motivo][0]], ['Lugar', LUGAR[c.lugar || c.roteiro[c.minuto - 1]][0]], ['Hora', RELOGIO(c.minuto)], ['Largou a arma', LUGAR[c.largou][0]], ['Papel', c.papeis.map(l => LUGAR[l][0]).join(' e ')], ['Mentira', 'Disse que estava ' + LUGAR[c.mentira][1]]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;

// ---------- armar o crime ----------
const PASSOS = ['Quem é o culpado?', 'Qual foi a arma?', 'Qual foi o motivo?', 'Por onde @ andou?', 'Quando foi o crime?', 'Onde @ largou a arma?', 'Onde está o papel rasgado?', 'Que mentira @ conta?', 'Confira o crime'];
const pronto = [() => R.culpado, () => R.arma, () => R.motivo, () => R.roteiro.length === M.MINUTOS && M.minutosPossiveis(R.roteiro).length, () => R.minuto, () => R.largou, () => R.papeis.length === 2, () => R.mentira, () => true];
const FALTA = ['Escolha o culpado.', 'Escolha a arma.', 'Escolha o motivo.', 'Complete os 7 minutos.', 'Escolha o minuto do crime.', 'Escolha onde a arma ficou.', 'Escolha dois lugares.', 'Escolha a mentira.', ''];
const novoRascunho = () => ({ culpado: '', arma: '', motivo: '', roteiro: [], minuto: 0, largou: '', papeis: [], mentira: '' });
function telaArmar() {
  const nome = R.culpado ? PESSOA[R.culpado][0] : '', selo = l => R.roteiro.map((x, i) => x === l ? i + 1 : 0).filter(Boolean).join(' ');
  let c = '';
  if (passo < 3) { const k = ['culpado', 'arma', 'motivo'][passo]; c = `${passo === 0 ? `<p class="dica">${esc(V.rival.nome)} vai tentar descobrir tudo isso.</p>` : ''}${grade(k, 'escolher', id => R[k] === id ? 'sim' : '')}${passo === 0 ? bt('Sortear um crime para mim', 'sortear') : ''}`; }
  if (passo === 3) {
    const pode = M.proximosDoRoteiro(R.roteiro), n = R.roteiro.length;
    c = `<p class="dica">${n < 7 ? `Minuto ${n + 1}: toque onde ${nome} estava às ${RELOGIO(n + 1)}. No minuto 7 volta para a sala.` : pronto[3]() ? 'Roteiro completo.' : 'Nesse roteiro não sobra hora para o crime. Apague e mude os minutos do meio.'}</p>
      ${planta('roteiro', l => ({ cl: pode.includes(l) ? 'livre' : n === 7 ? '' : 'off', selo: selo(l) }), R.roteiro)}${n ? bt('Apagar o último minuto', 'apagar') : ''}`;
  }
  if (passo === 4) {
    const pode = M.minutosPossiveis(R.roteiro);
    c = `<p class="dica">${nome} estava em um lugar a cada minuto. Escolha a hora do crime.</p><div>${R.roteiro.map((l, i) => bt(`${RELOGIO(i + 1)}, ${LUGAR[l][1]}`, 'minuto', i + 1, R.minuto === i + 1 ? 'forte' : pode.includes(i + 1) ? '' : 'off')).join('')}</div>`;
  }
  if (passo === 5) { const pode = M.ondeLargar(R.roteiro, R.minuto); c = `<p class="dica">Escolha um lugar por onde ${nome} passou depois do crime.</p>${planta('largou', l => ({ cl: R.largou === l ? 'aqui' : pode.includes(l) ? 'livre' : 'off', selo: R.largou === l ? 'Arma' : selo(l) }), R.roteiro)}`; }
  if (passo === 6) c = `<p class="dica">O papel revela o motivo e foi rasgado em dois. Esconda cada metade em um lugar.</p>${planta('papel', l => ({ cl: R.papeis.includes(l) ? 'aqui' : 'livre', selo: R.papeis.includes(l) ? 'Papel' : '' }))}`;
  if (passo === 7) { const pode = M.mentirasPossiveis(R.roteiro, R.minuto); c = `<p class="dica">Às ${RELOGIO(R.minuto)}, ${nome} estava ${LUGAR[R.roteiro[R.minuto - 1]][1]}. Onde vai dizer que estava?</p>${planta('mentira', l => ({ cl: R.mentira === l ? 'aqui' : pode.includes(l) ? 'livre' : 'off', selo: R.mentira === l ? 'Mentira' : R.roteiro[R.minuto - 1] === l ? 'Crime' : '' }))}`; }
  if (passo === 8) c = `${resumo(R)}<p class="dica">Depois de confirmar, o crime não muda mais.</p>${bt('Refazer do começo', 'refazer')}`;
  return `${topo(PASSOS[passo].replace('@', nome), passo ? 'passoVolta' : null, redondo(I.menu, 'opcoes', 'Opções'))}<p class="passo" style="margin:0 0 6px">Passo ${passo + 1} de ${PASSOS.length}</p><div>${c}</div><div class="estica"></div>${bt(passo === 8 ? 'Confirmar o crime' : 'Continuar', 'passoVai', '', 'fixo ' + (pronto[passo]() ? 'forte' : 'off'))}`;
}
const guardaR = () => gravar('rascunho', { c: V.codigo, R, passo });

// ---------- investigação ----------
const tenta = a => M.bloqueio(V, a);
const pontos = n => `<em>${'<i></i>'.repeat(n)}</em>`;
const pedacos = r => r.map(m => MOTIVO[m][0].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
function contar(a) {                            // frase de cada pista
  const l = LUGAR[a.lugar];
  if (a.tipo === 'andar') return `Você foi ${l[2]}.`;
  if (a.tipo === 'vasculhar') {
    const t = []; if (a.r.crime) t.push(`O relógio de Otávio parou às ${RELOGIO(a.r.crime)}. O crime foi aqui.`);
    if (a.r.arma) t.push(`Você achou a arma: ${minusc(ARMA[a.r.arma])}.`);
    if (a.r.papel) t.push(`Metade de um papel rasgado fala em ${pedacos(a.r.papel)}.`);
    return t.join(' ') || 'Nada fora do lugar.';
  }
  if (a.tipo === 'escutar') return a.r.minutos.length ? `${l[4]} O culpado passou aqui às ${a.r.minutos.map(RELOGIO).join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : `${l[3]} O culpado não passou aqui.`;
  const viu = a.r.viu.map(s => PESSOA[s][0]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  return `“Às ${RELOGIO(a.minuto)} eu estava ${LUGAR[a.r.lugar][1]}. ${viu ? `Vi ${viu}.` : 'Não vi ninguém.'}”`;
}
const cabeca = a => a.tipo === 'interrogar' ? PESSOA[a.quem][0] : { andar: LUGAR[a.lugar][0], vasculhar: 'Você vasculhou', escutar: 'Você escutou' }[a.tipo];
function telaInvestigar() {
  const aqui = V.agora[V.pos], u = V.acusacoes[V.acusacoes.length - 1], agoraAcusou = u && u.rodada === V.rodada;
  cenario.fundo(V.pos, aqui); som.ambiente(V.pos); som.tema(.22);
  const rv = V.rival, sit = rede.treino() ? 'Treino' : rv.confirmou ? `${esc(rv.nome)} já fechou` : `${esc(rv.nome)} investiga`;
  const ult = fala || (V.confirmou ? null : V.acoes.filter(a => a.rodada === V.rodada).pop());
  const cartao = V.confirmou ? `<div class="fala"><b>${agoraAcusou ? (u.certo ? 'Você acertou tudo.' : 'Algo nessa acusação está errado.') : 'Rodada fechada.'}</b>${agoraAcusou && !u.certo && V.acusacoes.length < M.MAX_ACUSACOES ? 'Você ainda tem 1 chance. ' : ''}Espere ${esc(rv.nome)} terminar.</div>`
    : ult ? `<div class="fala">${ult.r && ult.r.arma ? `<img src="${src('arma-' + ult.r.arma)}" decoding="sync" alt="">` : ''}<b>${cabeca(ult)}</b>${contar(ult)}</div>` : `<div class="fala"><b>${PESSOA[aqui][0]} está aqui.</b>${PESSOA[aqui][1]}.</div>`;
  const ac = (tipo, nome, extra = {}) => { const a = { tipo, ...extra }, b = tipo === 'andar' ? (V.confirmou || V.fichas < 1 ? 'x' : '') : tenta(a); return bt(`${nome}${pontos(M.CUSTO[tipo])}`, 'acao', tipo, b ? 'off' : ''); };
  return `<div class="barra"><div class="hora serifa">${HORA(V.rodada)}</div><div class="meio">Rodada ${V.rodada} de ${M.RODADAS}<br>${sit}</div><div class="tempo" aria-label="${V.fichas} fichas">${[1, 2, 3].map(k => `<i class="${k <= V.fichas ? 'tem' : ''}"></i>`).join('')}</div>${redondo(I.menu, 'opcoes', 'Opções')}</div>
    <div class="onde serifa">${LUGAR[V.pos][0]}</div><div class="estica"></div>${cartao}
    <div class="acoes">${ac('andar', 'Andar')}${ac('vasculhar', 'Vasculhar')}${ac('escutar', 'Escutar')}${ac('interrogar', 'Interrogar', { quem: aqui, minuto: livreMinuto(aqui) })}</div>
    <div class="trio">${bt('Caderno', 'abrir', 'caderno')}${bt('Acusar', 'abrir', 'acusar', porqueNaoAcusa() ? 'off' : '')}${bt('Fechar rodada', 'fechar', '', V.confirmou ? 'off' : V.fichas === 0 ? 'forte' : '')}</div>`;
}
const perguntou = (q, m) => V.acoes.some(a => a.tipo === 'interrogar' && a.quem === q && a.minuto === m && a.lugar === V.pos);
const livreMinuto = q => [1, 2, 3, 4, 5, 6, 7].find(m => !perguntou(q, m)) || 1;
const porqueNaoAcusa = () => V.confirmou ? 'Você já fechou esta rodada. Espere o rival.' : V.fichas < M.FICHAS ? 'A acusação só vale no começo da rodada, com as 3 fichas.' : '';

// ---------- painéis ----------
const formAcusar = nome => `${[['culpado', 'Quem?'], ['arma', 'Com quê?'], ['motivo', 'Por quê?'], ['lugar', 'Onde?']].map(([k, t]) => `<div><h3>${t}</h3>${grade(k, 'acusa', id => acus[k] === id ? 'sim' : marcas[k + ':' + id] === 'nao' ? 'nao' : '')}</div>`).join('')}${bt(nome, 'enviarAcusacao', '', ['culpado', 'arma', 'motivo', 'lugar'].every(k => acus[k]) ? 'forte' : 'off')}`;
const P = {
  andar: () => `${topo('Para onde?', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${planta('ir', l => ({ cl: l === V.pos ? 'aqui' : tenta({ tipo: 'andar', lugar: l }) ? 'off' : 'livre', cara: V.agora[l] }))}<p class="dica">Você está ${LUGAR[V.pos][1]}. Os lugares acesos têm passagem direta.</p>`,
  interrogar() {
    const q = V.agora[V.pos];
    return `${topo(`Interrogar ${PESSOA[q][0]}`, null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">Onde você estava às...</p><div>${[1, 2, 3, 4, 5, 6, 7].map(m => bt(RELOGIO(m), 'perguntar', m, tenta({ tipo: 'interrogar', quem: q, minuto: m }) ? 'off' : '')).join('')}</div>`;
  },
  acusar: () => `${topo('Acusar', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">A acusação usa a rodada inteira. ${V.acusacoes.length ? 'Esta é sua última chance.' : 'Você tem 2 chances.'}</p>${formAcusar('Acusar')}`,
  opcoes: () => `${topo('Opções', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${bt(som.ligado ? 'Desligar o som' : 'Ligar o som', 'som')}${bt('Como jogar', 'regras')}${V && V.meuCrime && !rede.treino() ? bt('Ver o crime que armei', 'abrir', 'meu') : ''}${bt('Sair e continuar depois', 'menu')}${bt('Desistir da partida', 'abrir', 'desistir', 'liso')}`,
  meu: () => `${topo('O crime que você armou', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${resumo(V.meuCrime)}`,
  desistir: () => `${topo('Desistir da partida?', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">${rede.treino() ? 'O treino termina e a solução aparece.' : `${esc(V.rival ? V.rival.nome : 'Seu rival')} vence esta partida.`}</p>${bt('Continuar jogando', 'fecharPainel', '', 'forte')}${bt('Desistir', 'desistir')}`,
  caderno() {
    const abas = [['pistas', 'Pistas'], ['quadro', 'Quadro'], ['marcas', 'Suspeitas']];
    return `${topo('Caderno', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<div class="abas">${abas.map(([k, n]) => `<button class="${aba === k ? 'sim' : ''}" data-f="aba" data-x="${k}">${n}</button>`).join('')}</div>${C[aba]()}`;
  },
};
const C = {
  pistas() {
    const l = V.acoes.filter(a => a.tipo !== 'andar').map(a => `<li><time>${HORA(a.rodada)}</time><div><b>${a.tipo === 'interrogar' ? PESSOA[a.quem][0] : LUGAR[a.lugar][0]}</b><br>${contar(a)}</div></li>`).concat(V.acusacoes.map(a => `<li><time>${HORA(a.rodada)}</time><div><b>Acusação errada</b><br>${PESSOA[a.culpado][0]}, ${minusc(ARMA[a.arma])}, ${MOTIVO[a.motivo][0].toLowerCase()}, ${LUGAR[a.lugar][1]}.</div></li>`)).reverse();
    return l.length ? `<ul class="lista">${l.join('')}</ul>` : '<p class="dica">Nenhuma pista ainda. Vasculhe, escute ou interrogue alguém.</p>';
  },
  quadro() {
    const v = V.acoes, crime = (v.find(a => a.r && a.r.crime) || { r: {} }).r.crime, dep = {}, visto = {}, passou = {};
    v.forEach(a => {
      if (a.tipo === 'interrogar') { dep[a.quem + a.minuto] = a.r.lugar; a.r.viu.forEach(s => { visto[s + a.minuto] = [a.r.lugar, a.quem]; }); }
      if (a.tipo === 'escutar') a.r.minutos.forEach(m => { passou[m] = a.lugar; });
      if (a.r && a.r.crime) passou[a.r.crime] = a.lugar;
    });
    const ms = [1, 2, 3, 4, 5, 6, 7], cab = `<tr><th></th>${ms.map(m => `<th class="${m === crime ? 'crime' : ''}">${RELOGIO(m)}</th>`).join('')}</tr>`;
    return `<div class="quadro"><table>${cab}<tr><th><b>Culpado</b></th>${ms.map(m => `<td class="${m === crime ? 'crime' : ''}">${passou[m] ? `<b>${CURTO[passou[m]]}</b>` : ''}</td>`).join('')}</tr>${M.SUSPEITOS.map(s => `<tr><th>${PESSOA[s][0]}</th>${ms.map(m => { const d = dep[s + m], w = visto[s + m]; return `<td class="${m === crime ? 'crime' : ''}">${d ? CURTO[d] : ''}${d && w ? '<br>' : ''}${w && w[0] !== d ? `<i>${CURTO[w[0]]}, diz ${PESSOA[w[1]][0]}</i>` : ''}</td>`; }).join('')}</tr>`).join('')}</table></div><p class="dica">A primeira linha mostra por onde o culpado passou. As outras mostram o que cada um contou.</p>`;
  },
  marcas: () => `<p class="dica">Toque uma vez para riscar, duas para destacar.</p>${['culpado', 'arma', 'motivo', 'lugar'].map(k => `<h3>${{ culpado: 'Suspeitos', arma: 'Armas', motivo: 'Motivos', lugar: 'Lugares' }[k]}</h3>${grade(k, 'marcar', id => marcas[k + ':' + id] || '')}`).join('')}`,
};
function abrir(nome) { painel = nome; desenhaPainel(true); }
function desenhaPainel(doTopo) { const p = $('painel'), y = p.scrollTop; p.classList.toggle('oculto', !painel); p.innerHTML = painel ? P[painel]() : ''; p.scrollTop = doTopo ? 0 : y; }
const fecharPainel = () => { painel = null; desenhaPainel(); };

// ---------- ligação com a partida ----------
function qualTela() {
  if (V.fase === 'esperando') return 'espera';
  if (V.fase === 'armar') return V.meuCrime ? 'esperaCrime' : 'armar';
  return V.fase;
}
function desenha() { const t = $('tela'), y = t.scrollTop, igual = t.dataset.t === tela + passo; t.innerHTML = T[tela](); t.dataset.t = tela + passo; t.scrollTop = igual ? y : 0; cenario.capa(['menu', 'regras', 'quem'].includes(tela)); atualizar.livre(); }
function ir(t) { tela = t; painel = null; desenhaPainel(); desenha(); }
function chegou(r, manterFala) {
  if (r.versao === versao && !r.visao) return;
  const antes = V; versao = r.versao; if (!r.visao) return; V = r.visao;
  if (!antes || antes.codigo !== V.codigo) { marcas = ler('marcas', {}); if (marcas.c !== V.codigo) marcas = { c: V.codigo }; acus = {}; fala = null; }
  if (!manterFala && antes && antes.rodada !== V.rodada) fala = null;
  const t = qualTela();
  if (t === 'armar' && !R) { const g = ler('rascunho', null); if (g && g.c === V.codigo) { R = g.R; passo = g.passo; } else { R = novoRascunho(); passo = 0; } }
  if (t === 'fim') return acabou(antes);
  const mudou = t !== tela;
  if (antes && antes.fase === 'investigar' && V.fase === 'investigar' && antes.rodada !== V.rodada) { cenario.raio(); avisar(`Rodada ${V.rodada}. São ${HORA(V.rodada)}.`); }
  if (antes && antes.fase === 'armar' && V.fase === 'investigar') { cenario.raio(true); avisar(`Descubra o crime que ${rede.treino() ? 'aconteceu no casarão' : V.rival.nome + ' armou'}.`, 4500); }
  if (mudou) ir(t); else { desenha(); if (painel) desenhaPainel(); }
}
function acabou(antes) {
  const nova = !antes || antes.fase !== 'fim'; if (!nova) return ir('fim');
  if (!rede.treino() && V.rival && ler('contada', '') !== V.codigo) {
    const k = V.rival.nome.toLowerCase(), p = ler('placar', {}), l = p[k] || [0, 0]; if (V.fim.vencedor >= 0) l[V.fim.vencedor === V.eu ? 0 : 1]++; p[k] = l; gravar('placar', p); gravar('contada', V.codigo);
  }
  if (!V.rival || V.fim.como === 'desistiu') return ir('fim');
  verCena();
}
function verCena() { fecharPainel(); final.preparar(V).then(() => final.mostrar(V, () => ir('fim'))); }
async function pedir(f, manterFala) {
  if (ocupado) return null; ocupado = true;
  const lento = setTimeout(() => avisar('Aguarde...', 9000), 900);
  try { const r = await f(); clearTimeout(lento); $('aviso').classList.remove('viva'); semRede = false; chegou(r, manterFala); return r; }
  catch (e) { clearTimeout(lento); negar(e.message || 'Não deu certo. Tente de novo.'); if (e.regra && V && V.codigo) reler(); return null; }
  finally { ocupado = false; }
}
const reler = () => rede.jogar('ver', {}).then(chegou).catch(() => {});
// consulta o servidor só enquanto precisa saber do rival
let ultima = 0, falhas = 0, desde = 0;
setInterval(async () => {
  if (!V || rede.treino() || V.fase === 'fim' || document.hidden || ocupado || ['menu', 'quem', 'regras'].includes(tela)) { desde = Date.now(); return; }
  const esperando = V.fase === 'esperando' || (V.fase === 'armar' && V.meuCrime) || V.confirmou || V.final;
  if (!esperando) desde = Date.now();
  const cada = falhas ? Math.min(60000, 4000 * 2 ** falhas) : !esperando ? 20000 : Date.now() - desde > 300000 ? 8000 : 2500;
  if (Date.now() - ultima < cada) return; ultima = Date.now();
  try { const r = await rede.jogar('ver', { versao }); falhas = 0; if (semRede) { semRede = false; avisar('A internet voltou.'); } if (!ocupado) chegou(r); }
  catch (e) { falhas++; if (!semRede) { semRede = true; avisar('Sem internet. A partida está guardada.'); } }
}, 500);

async function agirNo(a) {
  const b = tenta(a); if (b) return negar(b);
  const r = await pedir(() => rede.jogar('agir', { acao: a }), true); if (!r) return;
  fala = r.resultado; painel = null; desenhaPainel(); desenha();
  if (a.tipo === 'andar') som.passos();
  if (a.tipo === 'escutar') fala.r.minutos.length ? som.rastro(V.pos) : som.clique();
  if (a.tipo === 'vasculhar') Object.keys(fala.r).length ? som.achou() : som.clique();
  if (a.tipo === 'interrogar') som.clique();
}
const lerCampos = () => { if ($('nome')) perfil.nome = $('nome').value; if ($('codigo')) codigo = $('codigo').value.toUpperCase().replace(/[^A-Z]/g, ''); };

// ---------- toques ----------
const F = {
  menu() { fecharPainel(); ir('menu'); }, souNovo() { gravar('conhece', true); ir('regras'); }, jaJoguei() { gravar('conhece', true); ir('menu'); },
  regras() { fecharPainel(); ir('regras'); }, voltarRegras() { V && rede.guardada() && V.fase !== 'fim' ? ir(qualTela()) : ir('menu'); },
  sair() { location.href = '../index.html'; }, atualizar() { atualizar.agora(); },
  quem(x) { modo = x; ir('quem'); },
  detetive(x) { lerCampos(); perfil.detetive = x.split(':')[1]; som.clique(); desenha(); },
  async comecar() {
    lerCampos(); perfil.nome = perfil.nome.replace(/\s+/g, ' ').trim();
    if (modo === 'entrar' && codigo.length !== 4) return negar('O código tem 4 letras.');
    if (perfil.nome.length < 2) return negar('Escreva seu nome.');
    if (!perfil.detetive) return negar('Escolha seu detetive.');
    gravar('perfil', perfil); V = null; versao = 0; R = null;
    await pedir(async () => modo === 'criar' ? rede.criar(perfil.nome, perfil.detetive) : modo === 'entrar' ? rede.entrar(codigo, perfil.nome, perfil.detetive) : rede.comecarTreino(perfil.nome, perfil.detetive));
  },
  async retomar() { V = null; versao = 0; R = null; await pedir(() => rede.jogar('ver', {})); if (!V && !semRede) { /* a frase do erro já apareceu */ } },
  async mandar() {
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '?sala=' + V.codigo, text = `Vem jogar O Apagão da Meia-Noite comigo. Código: ${V.codigo}`;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); avisar('Link copiado.'); } } catch (e) { if (e.name !== 'AbortError') avisar(`Passe o código ${V.codigo} para seu rival.`); }
  },
  // armar
  escolher(x) { const [k, id] = x.split(':'); R[k] = id; som.clique(); guardaR(); desenha(); },
  sortear() { R = M.sortearCrime(); passo = 8; guardaR(); desenha(); }, refazer() { R = novoRascunho(); passo = 0; guardaR(); desenha(); },
  roteiro(l) {
    const n = R.roteiro.length; if (n >= 7) return negar('Os 7 minutos já estão completos.');
    if (!M.proximosDoRoteiro(R.roteiro).includes(l)) {
      const a = R.roteiro[n - 1];
      return negar(a && a !== l && !M.PASSAGENS[a].includes(l) ? `Não tem passagem direta ${LUGAR[a][1].replace(/^n/, 'd')} para lá.` : M.DIST_SALA[l] > 7 - n - 1 ? 'De lá não dá tempo de voltar para a sala.' : `${PESSOA[R.culpado][0]} precisa passar por 4 lugares e voltar para a sala.`);
    }
    R.roteiro.push(l); R.minuto = 0; R.largou = ''; R.mentira = ''; som.clique(); guardaR(); desenha();
  },
  apagar() { R.roteiro.pop(); R.minuto = 0; R.largou = ''; R.mentira = ''; guardaR(); desenha(); },
  minuto(x) {
    const m = +x; if (!M.minutosPossiveis(R.roteiro).includes(m)) return negar(!M.MINUTOS_CRIME.includes(m) ? `O crime acontece entre ${RELOGIO(3)} e ${RELOGIO(5)}.` : R.roteiro[m - 1] === 'sala' ? 'O crime não pode ser na sala.' : 'Depois desse minuto não há outro lugar no roteiro para largar a arma.');
    R.minuto = m; R.largou = ''; R.mentira = ''; som.clique(); guardaR(); desenha();
  },
  largou(l) { if (!M.ondeLargar(R.roteiro, R.minuto).includes(l)) return negar(l === R.roteiro[R.minuto - 1] ? 'A arma não pode ficar no lugar do crime.' : `${PESSOA[R.culpado][0]} não passou por ali depois do crime.`); R.largou = l; som.clique(); guardaR(); desenha(); },
  papel(l) { const p = R.papeis; if (p.includes(l)) p.splice(p.indexOf(l), 1); else if (p.length === 2) return negar('As duas metades já estão escondidas. Toque em uma para tirar.'); else p.push(l); som.clique(); guardaR(); desenha(); },
  mentira(l) { if (!M.mentirasPossiveis(R.roteiro, R.minuto).includes(l)) return negar('A mentira não pode ser o lugar do crime.'); R.mentira = l; som.clique(); guardaR(); desenha(); },
  passoVolta() { passo--; guardaR(); desenha(); },
  async passoVai() {
    if (!pronto[passo]()) return negar(passo === 3 && R.roteiro.length === 7 ? 'Mude o roteiro para sobrar hora para o crime.' : FALTA[passo]);
    $('aviso').classList.remove('viva'); if (passo < 8) { passo++; guardaR(); return desenha(); }
    const f = M.conferirCrime(R); if (f) return negar(f);
    if (await pedir(() => rede.jogar('armar', { crime: R }))) { localStorage.removeItem('apagao.rascunho'); R = null; }
  },
  // investigar
  acao(t) {
    const aqui = V.agora[V.pos];
    if (t === 'andar') { if (V.confirmou || V.fichas < 1) return negar(tenta({ tipo: 'andar', lugar: M.PASSAGENS[V.pos][0] })); return abrir('andar'); }
    if (t === 'interrogar') { const b = tenta({ tipo: t, quem: aqui, minuto: livreMinuto(aqui) }); return b ? negar(b) : abrir('interrogar'); }
    agirNo({ tipo: t });
  },
  ir(l) { agirNo({ tipo: 'andar', lugar: l }); }, perguntar(m) { agirNo({ tipo: 'interrogar', quem: V.agora[V.pos], minuto: +m }); },
  async fechar() {
    if (V.confirmou) return negar('Você já fechou esta rodada. Espere o rival.');
    if (V.fichas > 0 && !(fechaCerto === V.rodada)) { fechaCerto = V.rodada; return negar(`Você ainda tem ${V.fichas} ficha${V.fichas > 1 ? 's' : ''}. Toque de novo para fechar assim mesmo.`); }
    fala = null; await pedir(() => rede.jogar('confirmar'));
  },
  abrir(x) { if (x === 'acusar') { const b = porqueNaoAcusa(); if (b) return negar(b); } abrir(x); }, opcoes() { abrir('opcoes'); }, fecharPainel,
  aba(x) { aba = x; desenhaPainel(true); },
  marcar(x) { marcas[x] = { undefined: 'nao', nao: 'talvez', talvez: undefined }[marcas[x]]; gravar('marcas', marcas); som.clique(); desenhaPainel(); },
  acusa(x) { const [k, id] = x.split(':'); acus[k] = id; som.clique(); painel ? desenhaPainel() : desenha(); },
  async enviarAcusacao() {
    if (!['culpado', 'arma', 'motivo', 'lugar'].every(k => acus[k])) return negar('Complete a acusação: quem, com quê, por quê e onde.');
    const era = V.fase, r = await pedir(() => rede.jogar('acusar', { acusacao: acus })); if (!r) return;
    acus = {}; fecharPainel(); if (era === 'investigar' && V.fase !== 'fim') { r.resultado.certo ? som.achou() : som.negado(); if (!r.resultado.certo) avisar('Algo nessa acusação está errado.', 4500); }
  },
  async desistir() { fecharPainel(); await pedir(() => rede.jogar('desistir')); },
  som() { som.alternar(); desenhaPainel(); }, cena: verCena,
  outra() { const t = rede.treino(); rede.esquecer(); V = null; modo = t ? 'treino' : 'criar'; ir('quem'); }, encerrar() { rede.esquecer(); V = null; ir('menu'); },
  descobrir() { $('cobre').classList.add('oculto'); som.calar(false); },
};
let fechaCerto = 0;
document.addEventListener('click', e => { som.acordar(); const b = e.target.closest('[data-f]'); if (b && F[b.dataset.f]) F[b.dataset.f](b.dataset.x || ''); });
document.addEventListener('input', e => { if (e.target.id === 'codigo') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { som.calar(true); if (V && ['armar', 'investigar', 'final', 'esperaCrime'].includes(tela)) $('cobre').classList.remove('oculto'); }
  else if ($('cobre').classList.contains('oculto')) som.calar(false);
});

// ---------- começo ----------
// o som já fica pronto ao abrir. Se o navegador segurar, começa no primeiro toque em qualquer lugar da tela
som.acordar(); som.quandoTocar(() => { document.body.classList.remove('mudo'); cenario.abertura(); });
setTimeout(() => { if (som.ligado && !som.tocando()) document.body.classList.add('mudo'); }, 1200);
['pointerup', 'touchend', 'keydown'].forEach(n => document.addEventListener(n, () => som.acordar(), { passive: true }));
atualizar.iniciar(() => ['menu', 'regras'].includes(tela), avisar);
const sala = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
if (sala) {
  history.replaceState(null, '', location.pathname); const g = rede.guardada();
  if (g && g.codigo === sala) { tela = 'menu'; desenha(); F.retomar(); } else { gravar('conhece', true); modo = 'entrar'; codigo = sala; ir('quem'); }
} else desenha();
M.SUSPEITOS.forEach(x => { const i = new Image(); i.src = `img/pessoa-${x}.webp`; seguras.push(i); });
