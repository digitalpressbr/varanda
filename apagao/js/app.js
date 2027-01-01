// Telas do jogo. As regras estão em motor.js; aqui só aparece aceso o que elas permitem.
import * as M from './motor.js';
import { PESSOA, ARMA, MOTIVO, LUGAR, PLANTA, HORA, RELOGIO } from './textos.js';
import * as rede from './rede.js';
import { conselho, licao } from './dicas.js';
import * as video from './video.js';
import * as som from './som.js';
import * as falas from './falas.js';
import { TEMPOS } from './vozes.js';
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
let perfil = ler('perfil', { nome: '', detetive: '' }), codigo = '', convite = false;
let jogadores = ler('jogadores', []), busca = '', buscandoNomes = false, digitado = '', escolhido = '', detetive = '';   // tela de quem é você
let pendente = null;            // o que a pessoa tocou antes de dizer o nome
let abriu = false, deOnde = 'menu', notas = '';
let modo = 'criar', dicas = ler('dicas', true), licoes = [], licaoAgora = '';      // escolha do nível e dicas do treino
const FORA = ['nivel', 'menu', 'nomes', 'novo', 'entrar', 'regras'];      // telas fora da partida
const temPerfil = () => perfil.nome.trim().length > 1 && M.DETETIVES.includes(perfil.detetive);
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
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
  toca: icone('<path class="cheio" d="M8 5.5v13l11-6.500z"/>'),
  som: () => som.ligado ? icone('<path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>') : icone('<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 10l4 4M20 10l-4 4"/>'),
};
// botão padrão de todos os jogos da Varanda: volta para a tela com todos eles
const QUADROS = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="8" height="8" rx="2"/><rect x="11" y="1" width="8" height="8" rx="2"/><rect x="1" y="11" width="8" height="8" rx="2"/><rect x="11" y="11" width="8" height="8" rx="2"/></svg>';
const todosJogos = (cl = 'bt') => `<button class="${cl} todosJogos" data-f="sair">${QUADROS}Todos os jogos</button>`;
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

// frase de cada partida guardada, no botão Continuar
function descreve(g) {
  const i = g.info || {}, com = g.treino ? 'Treino' + (i.nivel ? ' ' + M.regra(i).nome : '') : i.rival ? `Contra ${i.rival}` : `Código ${g.codigo}`;
  return `${com}, ${{ esperando: 'esperando o rival', armar: 'armando o crime', investigar: `rodada ${i.rodada}`, final: 'última acusação', fim: 'terminou' }[i.fase] || 'em andamento'}`;
}
const pilula = `<button class="pilula" data-f="abrir" data-x="sair">Sair</button>`;

// ---------- telas ----------
const T = {
  menu() {
    cenario.fundo('casa'); som.ambiente('chuva', !abriu); som.tema(.2); abriu = true;
    const titulo = '<div class="titulo"><h1>O Apagão da Meia-Noite</h1><p>A luz caiu por 7 minutos. Quando voltou, Otávio Bragança estava morto.</p><p class="ouvir">Toque na tela para ouvir a tempestade</p></div><div class="estica"></div>', alto = `<div class="alto">${todosJogos('pilula')}${redondo(I.som(), 'som', som.ligado ? 'Desligar o som' : 'Ligar o som')}</div>`;
    // o menu aparece sempre inteiro; sem nome no aparelho, o jogo pergunta quem é só na hora de jogar
    const l = rede.guardadas(), eu = temPerfil();
    return `${alto}${titulo}${eu ? '' : `<div class="quemJoga"><p class="dica">Quem vai jogar?</p><div class="duplo">${bt('Já joguei', 'jaJoguei')}${bt('Sou novo', 'souNovo')}</div></div>`}<div class="menuBts">${l.map((g, k) => bt(`Continuar<small>${esc(descreve(g))}</small>`, 'retomar', g.codigo, k ? '' : 'forte')).join('')}${bt('Criar partida', 'nivel', 'criar', l.length ? '' : 'forte')}${bt('Entrar com código', 'comCodigo')}</div>
      <div class="duplo">${bt('Treinar sozinho', 'nivel', 'treino')}${bt('Como jogar', 'regras')}</div><div class="duplo">${bt(`${I.toca}Vídeo tutorial`, 'video', '', 'comIcone' + (ler('viuVideo', false) ? '' : ' guia'))}${bt('Ver em 360 graus', 'comodo')}</div>${bt('Atualizar', 'atualizar', '', 'liso')}
      ${eu ? `<button class="quemsou" data-f="jaJoguei"><img src="${src('rosto-' + perfil.detetive)}" decoding="sync" alt=""><span>Jogando: <b>${esc(perfil.nome)}</b></span><u>Trocar</u></button>` : ''}${marca}`;
  },
  nivel() {
    cenario.fundo('casa', null, true);
    const c = { easy: 'Mais tempo e uma ajuda ao acusar.', medium: 'Tempo na medida.', hard: 'Pouco tempo e uma só chance.' };
    return `${topo('Escolha o nível', 'menu')}<p class="dica">${modo === 'treino' ? 'O casarão arma um crime e você investiga.' : 'Vale para você e para seu rival.'}</p>
      <div class="niveis">${Object.entries(M.NIVEIS).map(([k, r]) => bt(`<b>${r.nome}</b><small>${c[k]}</small><small>${r.fichas} fichas por rodada, ${r.acusacoes === 1 ? '1 acusação' : r.acusacoes + ' acusações'}</small>`, 'nova', modo + ':' + k)).join('')}</div>
      ${modo === 'treino' ? `<button class="chave ${dicas ? 'sim' : ''}" role="switch" aria-checked="${dicas}" data-f="dicas"><span>Dicas passo a passo<small>Mostra o que fazer e por quê.</small></span><i></i></button>` : ''}<div class="estica"></div>`;
  },
  nomes() {
    cenario.fundo('casa', null, true);
    const c = semAcento(busca), l = jogadores.filter(j => semAcento(j.nome).includes(c));
    return `${topo('Quem é você?', 'menu')}${temPerfil() ? `<button class="quemsou" data-f="trocarDetetive"><img src="${src('rosto-' + perfil.detetive)}" decoding="sync" alt=""><span>Seu detetive: <b>${PESSOA[perfil.detetive][0]}</b></span><u>Trocar</u></button>` : ''}${jogadores.length > 10 ? `<input type="text" id="busca" autocomplete="off" value="${esc(busca)}" placeholder="Procurar nome">` : ''}
      <div class="nomes">${l.map(j => `<button class="bt" data-f="souEu" data-x="${esc(j.nome)}">${j.detetive ? `<img src="${src('rosto-' + j.detetive)}" decoding="sync" alt="">` : '<i></i>'}<span>${esc(j.nome)}</span></button>`).join('')}</div>
      ${l.length ? '' : `<p class="dica">${buscandoNomes ? 'Procurando os nomes...' : 'Nenhum nome encontrado.'}</p>`}<div class="estica"></div>${bt('Meu nome não está aqui', 'souNovo')}`;
  },
  novo() {
    cenario.fundo('casa', null, true);
    return `${topo(escolhido ? `Oi, ${esc(escolhido)}` : 'Sou novo', escolhido ? 'jaJoguei' : 'menu')}
      ${escolhido ? '' : `<div><p class="dica">Seu nome</p><input type="text" id="nome" maxlength="20" autocomplete="off" autocapitalize="words" value="${esc(digitado)}" placeholder="Escreva seu nome"></div>`}
      <div><p class="dica">Escolha seu detetive</p><div class="grade larga">${M.DETETIVES.map(d => ficha('detetive', d, 'detetive', detetive === d ? 'sim' : '')).join('')}</div></div>
      <div class="estica"></div>${bt('Continuar', 'guardarPerfil', '', 'forte')}`;
  },
  entrar() {
    cenario.fundo('casa', null, true);
    return `${topo('Entrar na partida', 'menu')}<div><p class="dica">Código que seu rival mandou</p><input type="text" class="codigo" id="codigo" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(codigo)}" placeholder="ABCD"></div>
      <div class="estica"></div>${bt('Entrar', 'nova', 'entrar', 'forte')}`;
  },
  regras() {
    cenario.fundo('casa', null, true);
    return `${topo('Como jogar', 'voltarRegras')}${bt(`${I.toca}Assistir ao vídeo, 3 minutos`, 'video', '', 'comIcone' + (ler('viuVideo', false) ? '' : ' forte'))}<div class="regras">
      <h3>1. Arme um crime</h3><p>Escolha culpado, arma e motivo. Depois monte o caminho do culpado no escuro: 5 cômodos seguidos, sem repetir. Ele começa embaixo e só passa de um cômodo para o vizinho.</p><p>Em um desses cômodos foi o crime. Por último, diga onde a arma ficou, onde estão as duas metades do papel e qual mentira o culpado conta. Isso vira pista para o seu rival.</p>
      <h3>2. Investigue o crime do rival</h3><p>Cada rodada dá algumas fichas. Andar, vasculhar e escutar gastam 1. Interrogar gasta 2.</p>
      <p><b>Vasculhar</b> abre o cômodo em 360 graus quando há sinal do crime. Procure sangue, pegadas, a arma e o papel rasgado. Toque para ampliar. O motivo certo aparece nas duas metades do papel.</p>
      <p><b>Escutar</b> mostra se o culpado passou por ali e a posição do cômodo no caminho dele, do 1º ao 5º.</p>
      <p><b>Interrogar</b> diz onde a pessoa estava e quem ela viu. Na primeira conversa, ela também pode dizer onde ouviu barulho: o culpado passou por lá. Só o culpado mente, e só sobre o minuto do crime.</p>
      <h3>3. Acuse</h3><p>Diga quem, com quê, por quê e onde foi o crime. São só esses 4 itens. O caminho, os papéis, a mentira e o lugar onde a arma ficou são pistas para chegar neles.</p><p>A acusação usa a rodada inteira. Quem gastar todas as chances sem acertar perde.</p>
      <h3>4. Vença</h3><p>Ganha quem desvendar primeiro. Se os dois acertarem na mesma rodada, ganha quem gastou menos fichas. Depois da rodada 12 amanhece, e cada um faz a última acusação.</p>
      <h3>Níveis</h3><p><b>Easy:</b> 5 fichas por rodada e 3 acusações. Se errar, o jogo diz quantos itens você acertou.</p><p><b>Medium:</b> 4 fichas e 2 acusações.</p><p><b>Hard:</b> 3 fichas e 1 acusação.</p></div>${deOnde === 'menu' ? `<div class="estica"></div>${bt('Aprender jogando, com dicas', 'aprender', '', 'forte fixo')}` : ''}`;
  },
  espera() {
    cenario.fundo('casa', null, true);
    return `${topo('Chame seu rival', null, pilula)}<div class="estica"></div><div><p class="dica">Código da partida</p><div class="codigao serifa">${V.codigo}</div>
      ${V.nivel ? `<p class="dica">Nível ${M.regra(V).nome}</p>` : ''}<p class="dica">Seu rival entra com este código ou abre o link no outro celular.</p>${bt('Mandar o link', 'mandar', '', 'forte')}<p class="passo">Esperando o rival entrar...</p></div><div class="estica"></div>`;
  },
  armar() { cenario.fundo('casa', null, true); som.ambiente('sotao'); som.tema(.3); return telaArmar(); },
  esperaCrime() {
    cenario.fundo('casa', null, true);
    return `${topo('Seu crime está armado', null, redondo(I.menu, 'opcoes', 'Opções'))}<div class="estica"></div><div><div class="contra"><div><img src="${src('rosto-' + V.detetive)}" decoding="sync" alt=""><b>${esc(V.nome)}</b>Pronto</div><div><img src="${src('rosto-' + V.rival.detetive)}" decoding="sync" alt=""><b>${esc(V.rival.nome)}</b>Armando o crime</div></div><p class="passo">A investigação começa quando os dois terminarem.</p></div><div class="estica"></div>${bt('Sair e voltar depois', 'abrir', 'sair')}`;
  },
  investigar() { return telaInvestigar(); },
  final() {
    cenario.fundo('sala', null, true); som.ambiente('sala');
    if (V.final) return `${topo('Acusação enviada')}<div class="estica"></div><p class="dica">Esperando ${esc(V.rival.nome)} fazer a última acusação.</p><div class="estica"></div>${bt('Sair e voltar depois', 'abrir', 'sair')}`;
    return `${topo('Amanheceu', null, redondo(I.menu, 'opcoes', 'Opções'))}<p class="dica">Faça sua última acusação. Ganha quem acertar mais itens.</p>${cartaoDica()}${bt('Abrir o caderno', 'abrir', 'caderno')}${formAcusar('Enviar acusação')}`;
  },
  fim() {
    const f = V.fim, ganhei = f.vencedor === V.eu, rv = V.rival ? esc(V.rival.nome) : '', pr = f.presos;
    cenario.fundo(pr[0] || pr[1] ? 'casa' : 'fuga', null, true); som.ambiente('estufa'); som.tema(.35);
    const t = f.como === 'desistiu' ? (ganhei ? `${rv} desistiu` : 'Você desistiu') : f.vencedor < 0 ? 'Empate' : ganhei ? 'Você venceu' : `${rv} venceu`;
    const eu = V.eu, ele = 1 - eu;
    const porque = f.como === 'desistiu' ? '' : f.como === 'resolveu' ? (pr[0] && pr[1] ? `Os dois desvendaram na mesma rodada. Você gastou ${f.gastas[eu]} fichas e ${rv} gastou ${f.gastas[ele]}.` : ganhei ? 'Você desvendou o crime primeiro.' : `${rv} desvendou o seu crime primeiro.`)
      : f.como === 'errou' ? (f.vencedor < 0 ? 'Os dois gastaram as chances de acusar.' : ganhei ? `${rv} gastou as chances de acusar.` : 'Você gastou suas chances de acusar.')
      : `Na última acusação você acertou ${f.certos[eu]} de 4 e ${rv} acertou ${f.certos[ele]}.`;
    const p = ler('placar', {})[V.rival ? V.rival.nome.toLowerCase() : ''];
    const so = rede.treino(), tt = so ? (pr[eu] ? 'Você desvendou o crime' : 'O culpado escapou') : t, pq = so ? (f.como === 'amanheceu' ? `Na última acusação você acertou ${f.certos[eu]} de 4.` : f.como === 'errou' ? 'Você gastou suas chances de acusar.' : pr[eu] ? `Você resolveu na rodada ${V.rodada} e gastou ${f.gastas[eu]} fichas.` : '') : porque;
    return `<div class="titulo"><h1>${tt}</h1>${pq ? `<p>${pq}</p>` : ''}${V.nivel ? `<p>Nível ${M.regra(V).nome}</p>` : ''}${p && !rede.treino() ? `<p>Placar: ${esc(V.nome)} ${p[0]}, ${rv} ${p[1]}.</p>` : ''}</div><div class="estica"></div>
      ${f.casoRival ? `<div><h3>O crime que você investigou</h3>${resumo(f.casoRival)}</div>` : ''}${V.meuCrime && !rede.treino() ? `<div><h3>O crime que você armou</h3>${resumo(V.meuCrime)}</div>` : ''}
      <div>${V.rival && f.como !== 'desistiu' ? bt('Ver a cena de novo', 'cena') : ''}${bt('Jogar outra', 'outra', '', 'forte')}${todosJogos()}${bt('Menu', 'encerrar', '', 'liso')}</div>`;
  },
};
const resumo = c => `<div class="resumo">${[['Culpado', PESSOA[c.culpado][0]], ['Arma', ARMA[c.arma]], ['Motivo', MOTIVO[c.motivo][0]], ['Lugar', LUGAR[c.lugar || c.roteiro[c.minuto - 1]][0]], ['Hora', RELOGIO(c.minuto)], ['Caminho', c.roteiro.filter((l, i) => l !== c.roteiro[i - 1]).map(l => LUGAR[l][0]).join(', ')], ['Largou a arma', LUGAR[c.largou][0]], ['Papel', c.papeis.map(l => LUGAR[l][0]).join(' e ')], ['Mentira', 'Disse que estava ' + LUGAR[c.mentira][1]]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;

// ---------- armar o crime ----------
// os 5 cômodos do caminho, em ordem: usado para armar e, no caderno, para mostrar o que já foi descoberto
const trilha = (n, de, crime = 0) => `<div class="trilha">${Array.from({ length: n }, (_, i) => { const l = de(i + 1); return `<div class="${l ? 'tem' : ''}${crime === i + 1 ? ' crime' : ''}"><b>${i + 1}º</b>${l ? `<img src="${src('mini-' + l)}" decoding="sync" alt="${LUGAR[l][0]}">` : '<em>?</em>'}<span>${l ? CURTO[l] : ''}</span></div>`; }).join('')}</div>`;
// por onde o jogador já sabe que o culpado passou: { minuto: lugar }
const conhecido = () => { const p = {}; V.acoes.forEach(a => { if (a.tipo === 'escutar') a.r.minutos.forEach(m => { p[m] = a.lugar; }); if (a.r && a.r.crime) p[a.r.crime] = a.lugar; }); return p; };
const ordem = l => { const m = Object.entries(conhecido()).find(([, x]) => x === l); return m ? m[0] + 'º' : ''; };
const crimeVisto = () => (V.acoes.find(a => a.r && a.r.crime) || { r: {} }).r.crime || 0;
const minutos = () => Array.from({ length: V.minutos || M.MINUTOS }, (_, i) => i + 1);
const PASSOS = ['Quem é o culpado?', 'Qual foi a arma?', 'Qual foi o motivo?', 'Por onde @ andou?', 'Em qual cômodo foi o crime?', 'Onde @ largou a arma?', 'Onde está o papel rasgado?', 'Que mentira @ conta?', 'Confira o crime'];
const pronto = [() => R.culpado, () => R.arma, () => R.motivo, () => R.roteiro.length === M.MINUTOS, () => R.minuto, () => R.largou, () => R.papeis.length === 2, () => R.mentira, () => true];
const FALTA = ['Escolha o culpado.', 'Escolha a arma.', 'Escolha o motivo.', 'Complete os 5 cômodos do caminho.', 'Escolha o cômodo do crime.', 'Escolha onde a arma ficou.', 'Escolha dois lugares.', 'Escolha a mentira.', ''];
const novoRascunho = () => ({ culpado: '', arma: '', motivo: '', roteiro: [], minuto: 0, largou: '', papeis: [], mentira: '' });
function telaArmar() {
  const nome = R.culpado ? PESSOA[R.culpado][0] : '', selo = l => R.roteiro.map((x, i) => x === l ? i + 1 : 0).filter(Boolean).join(' ');
  let c = '';
  if (passo < 3) { const k = ['culpado', 'arma', 'motivo'][passo]; c = `${passo === 0 ? `<p class="dica">${esc(V.rival.nome)} vai tentar descobrir tudo isso.${V.nivel ? ` Nível ${M.regra(V).nome}.` : ''}</p>` : ''}${grade(k, 'escolher', id => R[k] === id ? 'sim' : '')}${passo === 0 ? bt('Sortear um crime para mim', 'sortear') : ''}`; }
  if (passo === 3) {
    const pode = M.proximosDoRoteiro(R.roteiro), n = R.roteiro.length;
    c = `${trilha(M.MINUTOS, m => R.roteiro[m - 1])}<p class="dica">${n === M.MINUTOS ? 'Caminho pronto. Toque em Continuar.' : n ? `Toque no ${n + 1}º cômodo. Só acendem os vizinhos por onde ${nome} ainda não passou.` : `${nome} passou por 5 cômodos no escuro, sem repetir. Toque no 1º: sala, cozinha, adega ou garagem.`}</p>
      ${planta('roteiro', l => ({ cl: R.roteiro.includes(l) ? 'feito' : pode.includes(l) ? 'livre' : 'off', selo: selo(l) }), R.roteiro)}${n ? bt('Tirar o último cômodo', 'apagar') : ''}`;
  }
  if (passo === 4) {
    const pode = M.minutosPossiveis(R.roteiro);
    c = `<p class="dica">Este é o caminho de ${nome}. O crime foi no 2º, no 3º ou no 4º cômodo, porque depois ainda precisa dar tempo de fugir.</p>${planta('minuto', l => { const m = R.roteiro.indexOf(l) + 1; return { cl: R.minuto === m && m ? 'aqui' : pode.includes(m) ? 'livre' : 'off', selo: R.minuto === m && m ? 'Crime' : selo(l) }; }, R.roteiro)}${R.minuto ? `<p class="dica">O crime foi ${LUGAR[R.roteiro[R.minuto - 1]][1]}, às ${RELOGIO(R.minuto)}.</p>` : ''}`;
  }
  if (passo === 5) { const pode = M.ondeLargar(R.roteiro, R.minuto); c = `<p class="dica">Escolha um lugar por onde ${nome} passou depois do crime.</p>${planta('largou', l => ({ cl: R.largou === l ? 'aqui' : pode.includes(l) ? 'livre' : 'off', selo: R.largou === l ? 'Arma' : selo(l) }), R.roteiro)}`; }
  if (passo === 6) c = `<p class="dica">O papel revela o motivo e foi rasgado em dois. Esconda cada metade em um lugar.</p>${planta('papel', l => ({ cl: R.papeis.includes(l) ? 'aqui' : 'livre', selo: R.papeis.includes(l) ? 'Papel' : '' }))}`;
  if (passo === 7) { const pode = M.mentirasPossiveis(R.roteiro, R.minuto); c = `<p class="dica">Às ${RELOGIO(R.minuto)}, ${nome} estava ${LUGAR[R.roteiro[R.minuto - 1]][1]}. Onde vai dizer que estava?</p>${planta('mentira', l => ({ cl: R.mentira === l ? 'aqui' : pode.includes(l) ? 'livre' : 'off', selo: R.mentira === l ? 'Mentira' : R.roteiro[R.minuto - 1] === l ? 'Crime' : '' }))}`; }
  if (passo === 8) c = `${resumo(R)}<p class="dica">Depois de confirmar, o crime não muda mais.</p>${bt('Refazer do começo', 'refazer')}`;
  return `${topo(PASSOS[passo].replace('@', nome), passo ? 'passoVolta' : null, redondo(I.menu, 'opcoes', 'Opções'))}<div class="linhaPasso"><p class="passo">Passo ${passo + 1} de ${PASSOS.length}</p>${pilula}</div><div>${c}</div><div class="estica"></div>${bt(passo === 8 ? 'Confirmar o crime' : 'Continuar', 'passoVai', '', 'fixo ' + (pronto[passo]() ? 'forte' : 'off'))}`;
}
const guardaR = () => gravar('rascunho.' + V.codigo, { R, passo });

// ---------- investigação ----------
const tenta = a => M.bloqueio(V, a);
const pontos = n => `<em>${'<i></i>'.repeat(n)}</em>`;
const pedacos = r => r.map(m => MOTIVO[m][0].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
function contar(a) {                            // frase de cada pista
  const l = LUGAR[a.lugar];
  if (a.tipo === 'andar') return `Você foi ${l[2]}.`;
  if (a.tipo === 'vasculhar') {
    const t = []; if (a.r.crime) t.push(`Há sangue no chão, e o relógio de Otávio parou às ${RELOGIO(a.r.crime)}. O crime foi aqui.`);
    if (a.r.arma) t.push(`Você achou a arma: ${minusc(ARMA[a.r.arma])}.`);
    if (a.r.papel) t.push(`Metade de um papel rasgado fala em ${pedacos(a.r.papel)}.`);
    if (a.r.pegadas) t.push('Há pegadas no chão. O culpado passou aqui depois do crime.');
    return t.join(' ') || 'Nada fora do lugar.';
  }
  if (a.tipo === 'escutar') return a.r.minutos.length ? `${l[4]} ${a.r.minutos.length > 1 ? `O culpado passou aqui às ${a.r.minutos.map(RELOGIO).join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : `O culpado passou aqui às ${RELOGIO(a.r.minutos[0])}: foi o ${a.r.minutos[0]}º cômodo do caminho.`}` : `${l[3]} O culpado não passou aqui.`;
  const viu = a.r.viu.map(s => PESSOA[s][0]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  return `“Às ${RELOGIO(a.minuto)} eu estava ${LUGAR[a.r.lugar][1]}. ${viu ? `Vi ${viu}.` : 'Não vi ninguém.'}${a.r.ouviu ? ` Ouvi barulho ${LUGAR[a.r.ouviu][1]}.` : ''}”`;
}
// ---------- vozes ----------
// cada suspeito se apresenta uma vez por partida e responde com a própria voz. A legenda é igual à fala
let oi = '', saudou = [];
const falar = (q, partes, espera = 0) => som.voz(q, partes.map(p => TEMPOS[q][p.n]), espera);
const dito = a => `“Às ${RELOGIO(a.minuto)}? ${falas.resposta(a).map(p => p.t).join(' ')}”`;
function cumprimentar(espera) {
  const q = V.agora && V.agora[V.pos]; oi = ''; if (!q || V.fase !== 'investigar' || V.confirmou || saudou.includes(q)) return;
  oi = q; saudou.push(q); gravar('saudou.' + V.codigo, saudou); falar(q, [falas.fala.chegada(q)], espera);
}
const cabeca = a => a.tipo === 'interrogar' ? PESSOA[a.quem][0] : { andar: LUGAR[a.lugar][0], vasculhar: 'Você vasculhou', escutar: 'Você escutou' }[a.tipo];
// dica do treino: o que a última resposta ensina e o próximo passo recomendado
const comDicas = () => dicas && rede.treino();
const sugere = () => comDicas() && V ? conselho(V) : null;
function cartaoDica() {
  const d = sugere(); if (!d) return '';
  return `<div class="ajuda"><p><b>Dica</b>${licaoAgora ? licaoAgora + ' ' : ''}${d.texto}</p><button data-f="dicas" aria-label="Esconder as dicas">${I.fecha}</button>${d.falta ? `<div class="falta">${d.falta.map(([n, ok]) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓ ' : ''}${n}</span>`).join('')}</div>` : ''}</div>`;
}
function telaInvestigar() {
  const aqui = V.agora[V.pos], u = V.acusacoes[V.acusacoes.length - 1], agoraAcusou = u && u.rodada === V.rodada, regra = M.regra(V), dica = sugere(), acende = b => dica && dica.botao === b ? ' guia' : '';
  cenario.fundo(V.pos, aqui); som.ambiente(V.pos); som.tema(.16);
  const rv = V.rival, sit = rede.treino() ? 'Treino' + (V.nivel ? ', ' + regra.nome : '') : rv.confirmou ? `${esc(rv.nome)} já fechou` : `${esc(rv.nome)} investiga`;
  const ult = fala || (V.confirmou ? null : V.acoes.filter(a => a.rodada === V.rodada).pop());
  const ouvir = `<button class="ouve" data-f="repetir" aria-label="Ouvir de novo">${icone('<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>')}</button>`;
  const cartao = V.confirmou ? `<div class="fala"><b>${agoraAcusou ? (u.certo ? 'Você acertou tudo.' : errou(u)) : 'Rodada fechada.'}</b>${agoraAcusou && !u.certo && V.acusacoes.length < regra.acusacoes ? `Você ainda tem ${chances()}. ` : ''}Espere ${esc(rv.nome)} terminar.</div>`
    : oi === aqui && (!ult || ult.tipo === 'andar') ? `<div class="fala voz"><b>${PESSOA[aqui][0]}, ${PESSOA[aqui][1].toLowerCase()}</b>“${falas.fala.chegada(aqui).t}”${ouvir}</div>`
    : ult && ult.tipo === 'interrogar' ? `<div class="fala voz"><b>${PESSOA[ult.quem][0]}</b>${dito(ult)}${ouvir}</div>`
    : ult && dica && ult.tipo === 'andar' ? '' : ult ? `<div class="fala">${ult.r && ult.r.arma ? `<img src="${src('arma-' + ult.r.arma)}" decoding="sync" alt="">` : ''}<b>${cabeca(ult)}</b>${contar(ult)}</div>` : `<div class="fala"><b>${PESSOA[aqui][0]} está aqui.</b>${PESSOA[aqui][1]}.</div>`;
  const ac = (tipo, nome, extra = {}) => { const a = { tipo, ...extra }, b = tipo === 'andar' ? (V.confirmou || V.fichas < 1 ? 'x' : '') : tenta(a); return bt(`${nome}${pontos(M.CUSTO[tipo])}`, 'acao', tipo, (b ? 'off' : '') + acende(tipo)); };
  return `<div class="barra"><div class="hora serifa">${HORA(V.rodada)}</div><div class="meio">Rodada ${V.rodada} de ${M.RODADAS}<br>${sit}</div><div class="tempo" aria-label="${V.fichas} fichas">${Array.from({ length: regra.fichas }, (_, k) => k + 1).map(k => `<i class="${k <= V.fichas ? 'tem' : ''}"></i>`).join('')}</div>${redondo(I.menu, 'opcoes', 'Opções')}</div>
    <div class="onde"><span class="serifa">${LUGAR[V.pos][0]}</span><div class="pilulas"><button class="pilula" data-f="comodo" data-x="${V.pos}">Ver de cima</button>${pilula}</div></div>${atualizar.temNova() ? '<div class="nova"><span>Chegou uma versão nova.</span><button class="pilula" data-f="atualizarJa">Atualizar</button></div>' : ''}<div class="estica"></div>${cartao}${cartaoDica()}
    <div class="acoes">${ac('andar', 'Andar')}${ac('vasculhar', 'Vasculhar')}${ac('escutar', 'Escutar')}${ac('interrogar', 'Interrogar', { quem: aqui, minuto: livreMinuto(aqui) })}</div>
    <div class="trio">${bt('Caderno', 'abrir', 'caderno')}${bt('Acusar', 'abrir', 'acusar', (porqueNaoAcusa() ? 'off' : '') + acende('acusar'))}${bt('Fechar rodada', 'fechar', '', (V.confirmou ? 'off' : V.fichas === 0 ? 'forte' : '') + acende('fechar'))}</div>`;
}
const perguntou = (q, m) => V.acoes.some(a => a.tipo === 'interrogar' && a.quem === q && a.minuto === m && a.lugar === V.pos);
const livreMinuto = q => [1, 2, 3, 4, 5, 6, 7].find(m => !perguntou(q, m)) || 1;
const porqueNaoAcusa = () => V.confirmou ? 'Você já fechou esta rodada. Espere o rival.' : V.fichas < M.regra(V).fichas ? 'A acusação só vale no começo da rodada, com todas as fichas.' : '';

const chances = () => { const n = M.regra(V).acusacoes - V.acusacoes.length; return n === 1 ? '1 chance' : `${n} chances`; };
const errou = a => a.acertos === undefined ? 'Algo nessa acusação está errado.' : `Você acertou ${a.acertos} de 4 itens.`;
const guiado = (tipo, campo, x) => { const d = sugere(); return d && d.acao.tipo === tipo && String(d.acao[campo]) === String(x) ? ' guia' : ''; };

// ---------- painéis ----------
const formAcusar = nome => `${[['culpado', 'Quem?'], ['arma', 'Com quê?'], ['motivo', 'Por quê?'], ['lugar', 'Onde?']].map(([k, t]) => `<div><h3>${t}</h3>${grade(k, 'acusa', id => (acus[k] === id ? 'sim' : guiado('acusar', k, id)) || (marcas[k + ':' + id] === 'nao' ? 'nao' : ''))}</div>`).join('')}${bt(nome, 'enviarAcusacao', '', ['culpado', 'arma', 'motivo', 'lugar'].every(k => acus[k]) ? 'forte' : 'off')}`;
const P = {
  andar: () => `${topo('Para onde?', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${planta('ir', l => ({ cl: (l === V.pos ? 'aqui' : tenta({ tipo: 'andar', lugar: l }) ? 'off' : 'livre') + guiado('andar', 'lugar', l), cara: V.agora[l], selo: V.minutos === M.MINUTOS ? ordem(l) : '' }))}<p class="dica">Você está ${LUGAR[V.pos][1]}. Os lugares acesos têm passagem direta.${Object.keys(conhecido()).length && V.minutos === M.MINUTOS ? ' Os números mostram o caminho do culpado que você já descobriu.' : ''}</p>`,
  interrogar() {
    const q = V.agora[V.pos];
    return `${topo(`Interrogar ${PESSOA[q][0]}`, null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">Onde você estava às...</p><div>${minutos().map(m => bt(RELOGIO(m) + (conhecido()[m] ? `, o culpado estava ${LUGAR[conhecido()[m]][1]}` : ''), 'perguntar', m, (tenta({ tipo: 'interrogar', quem: q, minuto: m }) ? 'off' : '') + guiado('interrogar', 'minuto', m))).join('')}</div>`;
  },
  acusar: () => `${topo('Acusar', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">Acerte quem foi, a arma, o motivo e o cômodo do crime. O caminho, os papéis e onde a arma ficou são só pistas.</p><p class="dica">A acusação usa a rodada inteira. ${M.regra(V).acusacoes - V.acusacoes.length === 1 ? 'Esta é sua única chance.' : `Você tem ${chances()}.`}</p>${sugere() && sugere().itens ? `<p class="dica"><b>Dica:</b> marque ${sugere().itens}.</p>` : ''}${formAcusar('Acusar')}`,
  opcoes: () => `${topo('Opções', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${bt(som.ligado ? 'Desligar o som' : 'Ligar o som', 'som')}${rede.treino() ? bt(dicas ? 'Desligar as dicas' : 'Ligar as dicas', 'dicas') : ''}${bt('Como jogar', 'regras')}${V && V.meuCrime && !rede.treino() ? bt('Ver o crime que armei', 'abrir', 'meu') : ''}${bt('Sair e voltar depois', 'abrir', 'sair')}${todosJogos()}${bt('Desistir da partida', 'abrir', 'desistir', 'liso')}`,
  sair: () => `${topo('Sair da partida?', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">Ela fica guardada de onde você parou${V.fase === 'investigar' ? `, na rodada ${V.rodada}` : ''}. Para voltar, abra O Apagão da Meia-Noite e toque em Continuar.</p>${bt('Continuar jogando', 'fecharPainel', '', 'forte')}${bt('Menu do Apagão', 'menu')}${todosJogos()}`,
  meu: () => `${topo('O crime que você armou', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}${resumo(V.meuCrime)}`,
  desistir: () => `${topo('Desistir da partida?', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<p class="dica">${rede.treino() ? 'O treino termina e a solução aparece.' : `${esc(V.rival ? V.rival.nome : 'Seu rival')} vence esta partida.`}</p>${bt('Continuar jogando', 'fecharPainel', '', 'forte')}${bt('Desistir', 'desistir')}`,
  caderno() {
    const abas = [['pistas', 'Pistas'], ['quadro', 'Quadro'], ['marcas', 'Suspeitas'], ['notas', 'Anotar']];
    return `${topo('Caderno', null, redondo(I.fecha, 'fecharPainel', 'Fechar'))}<div class="abas">${abas.map(([k, n]) => `<button class="${aba === k ? 'sim' : ''}" data-f="aba" data-x="${k}">${n}</button>`).join('')}</div>${C[aba]()}`;
  },
};
const C = {
  pistas() {
    const cam = V.minutos === M.MINUTOS ? `<h3>Caminho do culpado</h3>${trilha(M.MINUTOS, m => conhecido()[m], crimeVisto())}` : '';
    const l = V.acoes.filter(a => a.tipo !== 'andar').map(a => `<li><time>${HORA(a.rodada)}</time><div><b>${a.tipo === 'interrogar' ? PESSOA[a.quem][0] : LUGAR[a.lugar][0]}</b><br>${contar(a)}${a.tipo === 'vasculhar' && Object.keys(a.r).length ? `<button class="pilula cena" data-f="comodo" data-x="${a.lugar}">Ver a cena</button>` : ''}</div></li>`).concat(V.acusacoes.map(a => `<li><time>${HORA(a.rodada)}</time><div><b>Acusação errada</b><br>${PESSOA[a.culpado][0]}, ${minusc(ARMA[a.arma])}, ${MOTIVO[a.motivo][0].toLowerCase()}, ${LUGAR[a.lugar][1]}.${a.acertos === undefined ? '' : ` ${errou(a)}`}</div></li>`)).reverse();
    return cam + (l.length ? `<ul class="lista">${l.join('')}</ul>` : '<p class="dica">Nenhuma pista ainda. Vasculhe, escute ou interrogue alguém.</p>');
  },
  quadro() {
    const v = V.acoes, crime = (v.find(a => a.r && a.r.crime) || { r: {} }).r.crime, dep = {}, visto = {}, passou = {};
    v.forEach(a => {
      if (a.tipo === 'interrogar') { dep[a.quem + a.minuto] = a.r.lugar; a.r.viu.forEach(s => { visto[s + a.minuto] = [a.r.lugar, a.quem]; }); }
      if (a.tipo === 'escutar') a.r.minutos.forEach(m => { passou[m] = a.lugar; });
      if (a.r && a.r.crime) passou[a.r.crime] = a.lugar;
    });
    const ms = minutos(), cab = `<tr><th></th>${ms.map(m => `<th class="${m === crime ? 'crime' : ''}">${RELOGIO(m)}</th>`).join('')}</tr>`;
    return `<div class="quadro"><table>${cab}<tr><th><b>Culpado</b></th>${ms.map(m => `<td class="${m === crime ? 'crime' : ''}">${passou[m] ? `<b>${CURTO[passou[m]]}</b>` : ''}</td>`).join('')}</tr>${M.SUSPEITOS.map(s => `<tr><th>${PESSOA[s][0]}</th>${ms.map(m => { const d = dep[s + m], w = visto[s + m]; return `<td class="${m === crime ? 'crime' : ''}">${d ? CURTO[d] : ''}${d && w ? '<br>' : ''}${w && w[0] !== d ? `<i>${CURTO[w[0]]}, diz ${PESSOA[w[1]][0]}</i>` : ''}</td>`; }).join('')}</tr>`).join('')}</table></div><p class="dica">A primeira linha mostra por onde o culpado passou. As outras mostram o que cada um contou.</p>`;
  },
  notas: () => `<p class="dica">Escreva o que quiser. Só você vê, e fica guardado nesta partida.</p><textarea id="notas" maxlength="4000" placeholder="Exemplo: Ícaro disse que estava na adega, mas ninguém viu.">${esc(notas)}</textarea><p class="dica">Nas outras páginas: <b>Pistas</b> guarda tudo o que você descobriu, <b>Quadro</b> mostra quem estava onde e <b>Suspeitas</b> serve para riscar quem você descartou.</p>`,
  marcas: () => `<p class="dica">Toque uma vez para riscar, duas para destacar.</p>${['culpado', 'arma', 'motivo', 'lugar'].map(k => `<h3>${{ culpado: 'Suspeitos', arma: 'Armas', motivo: 'Motivos', lugar: 'Lugares' }[k]}</h3>${grade(k, 'marcar', id => marcas[k + ':' + id] || '')}`).join('')}`,
};
function abrir(nome) { painel = nome; desenhaPainel(true); }
// troca o conteúdo da tela aproveitando as fotos que já estavam nela: sem isso, elas piscam a cada toque
function troca(e, html) {
  const velhas = {}; e.querySelectorAll('img').forEach(i => { if (i.complete) (velhas[i.getAttribute('src')] ||= []).push(i); });
  e.innerHTML = html; e.querySelectorAll('img').forEach(n => { const v = (velhas[n.getAttribute('src')] || []).shift(); if (v) { v.className = n.className; v.alt = n.alt; n.replaceWith(v); } });
}
function desenhaPainel(doTopo) { const p = $('painel'), y = p.scrollTop; p.classList.toggle('oculto', !painel); troca(p, painel ? P[painel]() : ''); p.scrollTop = doTopo ? 0 : y; volumes(); }
// na leitura o fundo quase some; com painel aberto ele abaixa
function volumes() {
  som.leitura(tela === 'regras' ? .05 : ['caderno', 'meu'].includes(painel) ? .12 : painel ? .35 : { nomes: .4, novo: .4, entrar: .4, armar: .55 }[tela] || 1);
  cenario.tempo(painel || tela === 'regras' ? 'calma' : tela === 'menu' ? 'capa' : FORA.includes(tela) || tela === 'fim' ? 'calma' : 'jogo');
}
const fecharPainel = () => { painel = null; desenhaPainel(); };

// ---------- ligação com a partida ----------
function qualTela() {
  if (V.fase === 'esperando') return 'espera';
  if (V.fase === 'armar') return V.meuCrime ? 'esperaCrime' : 'armar';
  return V.fase;
}
function desenha() { const t = $('tela'), y = t.scrollTop, igual = t.dataset.t === tela + passo; troca(t, T[tela]()); t.dataset.t = tela + passo; t.scrollTop = tela === 'investigar' && comDicas() ? t.scrollHeight : igual ? y : 0; volumes(); prender(); atualizar.livre(); }
function ir(t) { if (t !== tela) som.calarVoz(); if (t === 'menu') pendente = null; tela = t; painel = null; desenhaPainel(); desenha(); }
function chegou(r, manterFala) {
  if (r.versao === versao && !r.visao) return;
  const antes = V; versao = r.versao; if (!r.visao) return; V = r.visao;
  if (!antes || antes.codigo !== V.codigo) { marcas = ler('marcas.' + V.codigo, {}); notas = ler('notas.' + V.codigo, ''); acus = {}; fala = null; licoes = ler('licoes.' + V.codigo, []); licaoAgora = ''; oi = ''; saudou = ler('saudou.' + V.codigo, []); }
  rede.anotar({ rival: V.rival ? V.rival.nome : '', rodada: V.rodada, fase: V.fase, nivel: V.nivel });
  if (!manterFala && antes && antes.rodada !== V.rodada) fala = null;
  const t = qualTela();
  if (t === 'armar' && !R) { const g = ler('rascunho.' + V.codigo, null); if (g) { R = g.R; passo = g.passo; if (!R.roteiro.every((l, i) => M.proximosDoRoteiro(R.roteiro.slice(0, i)).includes(l))) { R.roteiro = []; R.minuto = 0; R.largou = R.mentira = ''; passo = Math.min(passo, 3); } } else { R = novoRascunho(); passo = 0; } }
  if (t === 'fim') return acabou(antes);
  const mudou = t !== tela;
  if (antes && antes.fase === 'investigar' && V.fase === 'investigar' && antes.rodada !== V.rodada) { cenario.raio(); avisar(`Rodada ${V.rodada}. São ${HORA(V.rodada)}.`); }
  if (antes && antes.fase === 'armar' && V.fase === 'investigar') { cenario.raio(true); avisar(`Descubra o crime que ${rede.treino() ? 'aconteceu no casarão' : V.rival.nome + ' armou'}.`, 4500); }
  if (mudou) ir(t); else { desenha(); if (painel) desenhaPainel(); }
  if (V.fase === 'investigar' && (!antes || antes.codigo !== V.codigo || antes.fase === 'armar')) { cumprimentar(antes && antes.fase === 'armar' ? 3.2 : 1.2); if (oi) desenha(); }
}
function acabou(antes) {
  const nova = !antes || antes.fase !== 'fim'; if (!nova) return ir('fim');
  const contadas = [].concat(ler('contada', []));
  if (!rede.treino() && V.rival && !contadas.includes(V.codigo)) {
    const k = V.rival.nome.toLowerCase(), p = ler('placar', {}), l = p[k] || [0, 0]; if (V.fim.vencedor >= 0) l[V.fim.vencedor === V.eu ? 0 : 1]++; p[k] = l; gravar('placar', p); gravar('contada', [V.codigo, ...contadas].slice(0, 30));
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
  if (!V || rede.treino() || V.fase === 'fim' || document.hidden || ocupado || FORA.includes(tela)) { desde = Date.now(); return; }
  const esperando = V.fase === 'esperando' || (V.fase === 'armar' && V.meuCrime) || V.confirmou || V.final;
  if (!esperando) desde = Date.now();
  const cada = falhas ? Math.min(60000, 4000 * 2 ** falhas) : !esperando ? 20000 : Date.now() - desde > 300000 ? 8000 : 2500;
  if (Date.now() - ultima < cada) return; ultima = Date.now();
  try { const r = await rede.jogar('ver', { versao }); falhas = 0; if (semRede) { semRede = false; avisar('A internet voltou.'); } if (!ocupado) chegou(r); }
  catch (e) { falhas++; if (!semRede) { semRede = true; avisar('Sem internet. A partida está guardada.'); } }
}, 500);

function aprendeu() { const l = comDicas() && V.fase !== 'fim' ? licao(V, licoes) : null; licaoAgora = l ? l[1] : ''; if (l) { licoes.push(l[0]); gravar('licoes.' + V.codigo, licoes); } }
async function agirNo(a) {
  const b = tenta(a); if (b) return negar(b);
  const r = await pedir(() => rede.jogar('agir', { acao: a }), true); if (!r) return;
  fala = r.resultado; aprendeu(); som.calarVoz(); oi = ''; if (a.tipo === 'andar') cumprimentar(1.1); painel = null; desenhaPainel(); desenha();
  if (a.tipo === 'andar') som.passos();
  if (a.tipo === 'escutar') som.destaque(4);
  if (a.tipo === 'escutar') fala.r.minutos.length ? som.rastro(V.pos) : som.clique();
  if (a.tipo === 'vasculhar') Object.keys(fala.r).length ? F.comodo(V.pos, true) : som.clique();
  if (a.tipo === 'interrogar') falar(a.quem, falas.resposta(fala), .15);
}
const lerCampos = () => { if ($('nome')) digitado = $('nome').value; if ($('codigo')) codigo = $('codigo').value.toUpperCase().replace(/[^A-Z]/g, ''); };

// ---------- toques ----------
const F = {
  menu() { V = null; versao = 0; R = null; ir('menu'); },
  video() {
    if ($('video')) return; som.calarVoz(); som.calar(true); if (!preso) { preso = true; history.pushState({ apagao: 1 }, ''); }
    video.abrir(bt('Treinar com dicas', 'videoTreino', '', 'forte') + bt('Assistir de novo', 'videoDeNovo') + bt('Fechar', 'videoFecha'), `<button class="redondo fechaVideo" data-f="videoFecha" aria-label="Fechar o vídeo">${I.fecha}</button>`, () => gravar('viuVideo', true));
  },
  videoFecha() { if (video.fechar()) { som.calar(false); desenha(); } }, videoDeNovo() { video.deNovo(); }, videoTreino() { F.videoFecha(); if (V) return; F.menu(); F.nivel('treino'); },
  regras() { deOnde = FORA.includes(tela) ? 'menu' : 'partida'; ir('regras'); }, voltarRegras() { deOnde === 'partida' && V ? ir(qualTela()) : ir('menu'); },
  // cômodo visto de cima e em 360 graus, por cima do jogo. Na partida não tem pista de exemplo, e os alfinetes ficam guardados com ela
  // l = lugar da partida (vazio: visita pelo menu). buscar = veio do Vasculhar e já abre por dentro
  comodo(l, buscar) {
    if ($('comodo')) return; som.calarVoz(); som.clique(); const a = l && V.acoes.find(a => a.tipo === 'vasculhar' && a.lugar === l);
    window.__cena = l ? { partida: V.codigo, lugar: l, r: a ? a.r : {}, buscar: buscar === true } : null;
    const f = document.createElement('iframe'); f.id = 'comodo'; f.title = l ? LUGAR[l][0] : 'Cômodos do casarão'; f.src = 'comodo.html'; f.allow = 'autoplay';
    document.body.append(f); som.ambiente(l || 'sala'); som.tema(.1); cenario.tempo('calma'); if (!preso) { preso = true; history.pushState({ apagao: 1 }, ''); }
  },
  repetir() { const u = V.acoes[V.acoes.length - 1], q = V.agora[V.pos]; som.calarVoz(); if (oi) falar(q, [falas.fala.chegada(q)]); else if (u && u.tipo === 'interrogar') falar(u.quem, falas.resposta(u)); if (!som.ligado) avisar('O som está desligado. Ligue no menu.'); },
  sair() { location.href = '../index.html'; }, atualizar() { atualizar.agora(); }, atualizarJa() { location.href = location.pathname + '?sala=' + V.codigo; },
  // quem é você
  jaJoguei() { busca = ''; buscarNomes(); ir('nomes'); },
  souNovo() { escolhido = ''; detetive = ''; digitado = tela === 'nomes' ? busca : ''; ir('novo'); },
  souEu(nome) { const j = jogadores.find(x => x.nome === nome); if (j && j.detetive) return usarPerfil(nome, j.detetive); escolhido = nome; detetive = ''; ir('novo'); },
  trocarDetetive() { escolhido = perfil.nome; detetive = perfil.detetive; ir('novo'); },
  detetive(x) { lerCampos(); detetive = x.split(':')[1]; som.clique(); desenha(); },
  async guardarPerfil() {
    lerCampos(); const nome = escolhido || digitado.replace(/\s+/g, ' ').trim(), novo = !escolhido;
    if (nome.length < 2) return negar('Escreva seu nome.');
    if (novo && jogadores.some(j => semAcento(j.nome) === semAcento(nome))) return negar('Esse nome já existe. Se é você, volte e toque em Já joguei. Se não é, ponha o sobrenome.');
    if (!detetive) return negar('Escolha seu detetive.');
    if (ocupado) return; ocupado = true;
    const r = await rede.cadastrar(nome, detetive, novo).catch(() => null); ocupado = false;      // sem internet segue só neste aparelho
    if (r && r.resultado === 'existe') { buscarNomes(); return negar('Esse nome já existe. Se é você, volte e toque em Já joguei. Se não é, ponha o sobrenome.'); }
    usarPerfil(nome, detetive, novo);
  },
  // partidas
  nivel(x) { if (semNome('nivel', x)) return; modo = x; ir('nivel'); }, aprender() { if (semNome('aprender')) return; dicas = true; gravar('dicas', dicas); F.nova('treino:easy'); },
  dicas() { dicas = !dicas; gravar('dicas', dicas); licaoAgora = ''; som.clique(); if (painel) fecharPainel(); desenha(); if (!FORA.includes(tela)) avisar(dicas ? 'Dicas ligadas.' : 'Dicas desligadas. Para ligar de novo, abra o menu.'); },
  comCodigo() { if (semNome('comCodigo')) return; codigo = ''; convite = false; ir('entrar'); },
  async nova(x) {
    let nivel; [x, nivel] = x.split(':');
    lerCampos();
    if (x === 'entrar' && codigo.length !== 4) return negar('O código tem 4 letras.');
    if (x === 'treino' && rede.guardadas().some(g => g.treino) && Date.now() - trocaTreino > 6000) { trocaTreino = Date.now(); return negar('Você tem um treino guardado. Toque de novo para apagar e começar outro.'); }
    V = null; versao = 0; R = null; convite = false; trocaTreino = 0;
    await pedir(async () => x === 'criar' ? rede.criar(perfil.nome, perfil.detetive, nivel) : x === 'entrar' ? rede.entrar(codigo, perfil.nome, perfil.detetive) : rede.comecarTreino(perfil.nome, perfil.detetive, nivel));
    if (!V && tela === 'fim') ir('menu');
  },
  async retomar(c) {
    V = null; versao = 0; R = null; if (!rede.abrir(c)) return desenha();
    ocupado = false; try { chegou(await rede.jogar('ver', {})); } catch (e) { negar(e.message); if (e.regra && /Não achei/.test(e.message)) { rede.esquecer(c); desenha(); } }
  },
  async mandar() {
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '?sala=' + V.codigo, text = `Vem jogar O Apagão da Meia-Noite comigo. Código: ${V.codigo}`;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); avisar('Link copiado.'); } } catch (e) { if (e.name !== 'AbortError') avisar(`Passe o código ${V.codigo} para seu rival.`); }
  },
  // armar
  escolher(x) { const [k, id] = x.split(':'); R[k] = id; som.clique(); guardaR(); desenha(); },
  sortear() { R = M.sortearCrime(); passo = 8; guardaR(); desenha(); }, refazer() { R = novoRascunho(); passo = 0; guardaR(); desenha(); },
  roteiro(l) {
    const n = R.roteiro.length; if (n >= M.MINUTOS) return negar('O caminho já tem os 5 cômodos.');
    if (R.roteiro.includes(l)) return negar(`${PESSOA[R.culpado][0]} já passou por aí. O caminho não repete cômodo.`);
    if (!M.proximosDoRoteiro(R.roteiro).includes(l)) {
      const a = R.roteiro[n - 1];
      return negar(!a ? 'O caminho começa embaixo: sala, cozinha, adega ou garagem.' : !M.PASSAGENS[a].includes(l) ? `Não tem passagem direta ${LUGAR[a][1].replace(/^n/, 'd')} para lá.` : 'Por aí o caminho não chega a 5 cômodos.');
    }
    R.roteiro.push(l); R.minuto = 0; R.largou = ''; R.mentira = ''; som.clique(); guardaR(); desenha();
  },
  apagar() { R.roteiro.pop(); R.minuto = 0; R.largou = ''; R.mentira = ''; guardaR(); desenha(); },
  minuto(l) {
    const m = R.roteiro.indexOf(l) + 1; if (!M.minutosPossiveis(R.roteiro).includes(m)) return negar(!m ? `${PESSOA[R.culpado][0]} não passou por aí.` : l === 'sala' ? 'O crime não pode ser na sala.' : m === 1 ? 'No 1º cômodo ainda não: o crime foi no 2º, no 3º ou no 4º.' : 'No 5º cômodo não: depois do crime ainda falta fugir e largar a arma.');
    R.minuto = m; R.largou = ''; R.mentira = ''; som.clique(); guardaR(); desenha();
  },
  largou(l) { if (!M.ondeLargar(R.roteiro, R.minuto).includes(l)) return negar(l === R.roteiro[R.minuto - 1] ? 'A arma não pode ficar no lugar do crime.' : `${PESSOA[R.culpado][0]} não passou por ali depois do crime.`); R.largou = l; som.clique(); guardaR(); desenha(); },
  papel(l) { const p = R.papeis; if (p.includes(l)) p.splice(p.indexOf(l), 1); else if (p.length === 2) return negar('As duas metades já estão escondidas. Toque em uma para tirar.'); else p.push(l); som.clique(); guardaR(); desenha(); },
  mentira(l) { if (!M.mentirasPossiveis(R.roteiro, R.minuto).includes(l)) return negar('A mentira não pode ser o lugar do crime.'); R.mentira = l; som.clique(); guardaR(); desenha(); },
  passoVolta() { passo--; guardaR(); desenha(); },
  async passoVai() {
    if (!pronto[passo]()) return negar(FALTA[passo]);
    $('aviso').classList.remove('viva'); if (passo < 8) { passo++; guardaR(); return desenha(); }
    const f = M.conferirCrime(R); if (f) return negar(f);
    if (await pedir(() => rede.jogar('armar', { crime: R }))) { localStorage.removeItem('apagao.rascunho.' + V.codigo); R = null; }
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
    fala = null; licaoAgora = ''; oi = ''; som.calarVoz(); await pedir(() => rede.jogar('confirmar'));
  },
  abrir(x) { if (x === 'acusar') { const b = porqueNaoAcusa(); if (b) return negar(b); } abrir(x); }, opcoes() { abrir('opcoes'); }, fecharPainel,
  aba(x) { aba = x; desenhaPainel(true); },
  marcar(x) { marcas[x] = { undefined: 'nao', nao: 'talvez', talvez: undefined }[marcas[x]]; gravar('marcas.' + V.codigo, marcas); som.clique(); desenhaPainel(); },
  acusa(x) { const [k, id] = x.split(':'); acus[k] = id; som.clique(); painel ? desenhaPainel() : desenha(); },
  async enviarAcusacao() {
    if (!['culpado', 'arma', 'motivo', 'lugar'].every(k => acus[k])) return negar('Complete a acusação: quem, com quê, por quê e onde.');
    const era = V.fase, r = await pedir(() => rede.jogar('acusar', { acusacao: acus })); if (!r) return;
    acus = {}; fecharPainel(); if (era === 'investigar' && V.fase !== 'fim') { r.resultado.certo ? som.achou() : som.negado(); if (!r.resultado.certo) avisar(errou(r.resultado), 4500); aprendeu(); desenha(); }
  },
  async desistir() { fecharPainel(); await pedir(() => rede.jogar('desistir')); },
  som() { som.alternar(); painel ? desenhaPainel() : desenha(); }, cena: verCena,
  outra() { const t = rede.treino(); rede.esquecer(V.codigo); V = null; versao = 0; F.nivel(t ? 'treino' : 'criar'); }, encerrar() { rede.esquecer(V.codigo); F.menu(); },
  descobrir() { $('cobre').classList.add('oculto'); som.calar(false); },
};
let fechaCerto = 0, trocaTreino = 0;
const semNome = (f, x) => { if (temPerfil()) return false; F.jaJoguei(); pendente = [f, x]; avisar('Primeiro, diga quem é você.'); return true; };
function usarPerfil(nome, d, novo) {
  perfil = { nome, detetive: d }; gravar('perfil', perfil); busca = '';
  jogadores = [{ nome, detetive: d }, ...jogadores.filter(j => semAcento(j.nome) !== semAcento(nome))]; gravar('jogadores', jogadores);
  if (pendente) { const [f, x] = pendente; pendente = null; return F[f](x); }
  if (convite) return ir('entrar'); if (novo) { deOnde = 'menu'; return ir('regras'); } ir('menu');
}
let nomesEm = 0;
async function buscarNomes() {
  if (buscandoNomes || Date.now() - nomesEm < 60000) return; buscandoNomes = true;
  try { const l = await rede.nomes(); nomesEm = Date.now(); const daqui = jogadores.filter(j => !l.some(x => semAcento(x.nome) === semAcento(j.nome))); jogadores = [...l, ...daqui]; gravar('jogadores', jogadores); } catch (e) {}
  buscandoNomes = false; if (tela === 'nomes') desenha();
}
// botão Voltar do celular: no meio da partida pergunta antes de sair, nas outras telas volta uma
let preso = false;
function fecharComodo() { const f = $('comodo'); if (f) { f.remove(); som.olhar(null); desenha(); if (painel) desenhaPainel(); } }
window.addEventListener('message', e => { if (e.origin !== location.origin) return; if (e.data === 'fecharComodo') fecharComodo(); else if (e.data && M.LUGARES.includes(e.data.som) && $('comodo')) { som.ambiente(e.data.som); som.olhar(e.data.olhar || null); } });
function prender() { if (!preso && tela !== 'menu') { preso = true; history.pushState({ apagao: 1 }, ''); } }
window.addEventListener('popstate', () => {
  preso = false; if ($('video')) { F.videoFecha(); prender(); return; } if ($('comodo')) { fecharComodo(); return; } if (tela === 'menu') return history.back();
  if (tela === 'regras') F.voltarRegras(); else if (FORA.includes(tela)) ir('menu'); else if (tela === 'fim') F.encerrar(); else if (painel) fecharPainel(); else abrir('sair');
  prender();
});
document.addEventListener('click', e => { som.acordar(); const b = e.target.closest('[data-f]'); if (b && F[b.dataset.f]) F[b.dataset.f](b.dataset.x || ''); });
document.addEventListener('input', e => {
  if (e.target.id === 'notas') { notas = e.target.value; gravar('notas.' + V.codigo, notas); }
  if (e.target.id === 'busca') { busca = e.target.value; const l = e.target.selectionStart; desenha(); $('busca').focus(); $('busca').setSelectionRange(l, l); }
  if (e.target.id === 'codigo') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { som.calar(true); if (V && ['armar', 'investigar', 'final', 'esperaCrime'].includes(tela)) $('cobre').classList.remove('oculto'); }
  else if ($('cobre').classList.contains('oculto') && !$('video')) som.calar(false);
});

// ---------- começo ----------
// o som já fica pronto ao abrir. Se o navegador segurar, começa no primeiro toque em qualquer lugar da tela
som.acordar(); som.quandoTocar(() => { document.body.classList.remove('mudo'); cenario.abertura(); });
setTimeout(() => { if (som.ligado && !som.tocando()) document.body.classList.add('mudo'); }, 1200);
['pointerup', 'touchend', 'keydown'].forEach(n => document.addEventListener(n, () => som.acordar(), { passive: true }));
atualizar.iniciar(() => ['menu', 'regras'].includes(tela) && !$('comodo') && !$('video'), avisar, () => { if (tela === 'investigar' && !painel && !$('comodo')) desenha(); });
const sala = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
if (sala) {
  history.replaceState(null, '', location.pathname);
  if (rede.guardadas().some(g => g.codigo === sala)) { desenha(); F.retomar(sala); } else { codigo = sala; convite = true; ir(temPerfil() ? 'entrar' : 'menu'); }
} else desenha();
M.SUSPEITOS.forEach(x => { const i = new Image(); i.src = `img/pessoa-${x}.webp`; seguras.push(i); });
