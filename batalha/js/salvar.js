// Progresso guardado no próprio aparelho (localStorage), um para cada jogador (nome).
// Cada jogador tem: fases liberadas, melhorias escolhidas e a partida em andamento (até qual checkpoint chegou).
const CHAVE = 'cameraman-floresta-v2', ANTIGA = 'cameraman-floresta-v1';
let temporadaAtual = 1;       // temporada do ranking em vigor (chega em conferirTemporada); jogador novo já nasce nela

function perfilNovo() {
  return {
    desbloqueada: 1,           // maior fase liberada
    melhorias: {},             // { "1": "energia", "2": "dano", ... } uma escolha por fase vencida
    jaJogou: false,
    partida: null,             // partida em andamento: fase, checkpoint, vidas, munição, caixas já pegas...
    recordes: {},              // { "1": { pontos, tempo, estrelas } } melhor pontuação de cada fase
    rank: 'pendente',          // ranking online: 'pendente' (ainda não cadastrou) | 'ok' | 'ocupado' (o nome é de outro jogador)
    enviado: 0,                // total de pontos que já subiu para o ranking
    temporada: temporadaAtual, // temporada do ranking em que os recordes foram feitos
    dono: '',                  // código do nome no ranking quando o jogador veio de outro aparelho (vazio = o deste aparelho)
    guardado: '',              // último progresso que subiu para o servidor (para não mandar de novo sem mudança)
  };
}
function basePadrao() {
  return {
    perfis: {}, atual: null, herdado: null,
    som: { ligado: true, volume: 0.8 },
    graficos: 'auto',          // auto | alta | media | baixa
    mira: 1,                   // velocidade da mira (0,5 a 2)
    tiroAuto: false,           // atira sozinho quando a mira está em cima do robô
    dono: '',                  // código deste aparelho no ranking (sorteado uma vez): prova que o nome é daqui
    rankCache: { lista: [], quando: 0 },     // última lista do ranking que chegou (aparece mesmo sem internet)
    reinicio: 0,               // último reinício geral aplicado neste aparelho (ver REINICIO em config.js)
    temporadaCerta: false,     // conserto de 13/12/2026 já aplicado (ver conferirTemporada)
  };
}

export function carregar() {
  let base = basePadrao();
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) {
      const lido = JSON.parse(t);
      base = Object.assign(base, lido);
      base.som = Object.assign(basePadrao().som, lido.som || {});
    } else {
      // quem já jogava antes de existir o nome: o progresso antigo vai para o primeiro nome digitado
      const v = localStorage.getItem(ANTIGA);
      if (v) {
        const a = JSON.parse(v);
        if (a.som) base.som = Object.assign(base.som, a.som);
        if (a.graficos) base.graficos = a.graficos;
        if (a.mira) base.mira = a.mira;
        if (a.jaJogou) base.herdado = Object.assign(perfilNovo(), { desbloqueada: a.desbloqueada || 1, melhorias: a.melhorias || {}, jaJogou: true });
      }
    }
  } catch (e) { base = basePadrao(); }
  for (const n in base.perfis) base.perfis[n] = Object.assign(perfilNovo(), base.perfis[n]);      // perfil antigo ganha os campos novos
  if (base.herdado) base.herdado = Object.assign(perfilNovo(), base.herdado);
  if (!base.dono || base.dono.length < 16) {
    const b = new Uint8Array(16); (globalThis.crypto || { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = Math.random() * 256; } }).getRandomValues(b);
    base.dono = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(CHAVE, JSON.stringify(base)); } catch (e) { /* segue sem gravar */ }
  }
  if (!base.rankCache || !Array.isArray(base.rankCache.lista)) base.rankCache = { lista: [], quando: 0 };
  const vazio = perfilNovo();
  const d = { base };
  const campoPerfil = c => Object.defineProperty(d, c, { get: () => (base.perfis[base.atual] || vazio)[c], set: v => { if (base.perfis[base.atual]) base.perfis[base.atual][c] = v; }, enumerable: true });
  ['desbloqueada', 'melhorias', 'jaJogou', 'partida', 'recordes', 'rank', 'enviado', 'temporada', 'dono', 'guardado'].forEach(campoPerfil);
  const campoBase = c => Object.defineProperty(d, c, { get: () => base[c], set: v => { base[c] = v; }, enumerable: true });
  ['som', 'graficos', 'mira', 'tiroAuto', 'atual'].forEach(campoBase);
  return d;
}

export function gravar(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d.base)); } catch (e) { /* sem espaço: segue sem gravar */ }
}

export function limparNome(txt) { return String(txt || '').replace(/\s+/g, ' ').trim().slice(0, 14); }

// lista dos jogadores deste aparelho, com um resumo de cada um
export function jogadores(d) {
  return Object.keys(d.base.perfis).map(nome => {
    const p = d.base.perfis[nome];
    return { nome, fase: p.partida ? p.partida.fase : Math.min(p.desbloqueada, 10), emAndamento: !!p.partida, melhorias: Object.keys(p.melhorias).length, pontos: somaRecordes(p.recordes) };
  });
}

// entra com um nome: usa o jogador que já existe (sem diferenciar maiúscula) ou cria um novo
export function entrar(d, nomeDigitado) {
  const nome = limparNome(nomeDigitado);
  if (!nome) return false;
  const existente = Object.keys(d.base.perfis).find(n => n.toLowerCase() === nome.toLowerCase());
  if (existente) d.base.atual = existente;
  else {
    d.base.perfis[nome] = d.base.herdado || perfilNovo();
    d.base.herdado = null;
    d.base.atual = nome;
  }
  gravar(d);
  return true;
}

// jogador que já existe neste aparelho com esse nome (sem diferenciar maiúscula), ou null
export function existente(d, nome) { return Object.keys(d.base.perfis).find(n => n.toLowerCase() === limparNome(nome).toLowerCase()) || null; }

// troca o nome do jogador (o progresso vai junto); usado quando o nome já era de outro jogador no ranking
export function renomear(d, antigo, novoNome) {
  const novo = limparNome(novoNome);
  if (!novo || !d.base.perfis[antigo] || existente(d, novo)) return false;
  d.base.perfis[novo] = d.base.perfis[antigo]; delete d.base.perfis[antigo];
  if (d.base.atual === antigo) d.base.atual = novo;
  gravar(d);
  return true;
}

// Progresso que sobe junto do nome, para o jogador continuar em outro aparelho (a partida em andamento não vai).
export function progressoDe(d, reinicio) {
  const p = d.base.perfis[d.base.atual];
  return p ? { v: 1, reinicio, temporada: p.temporada, desbloqueada: p.desbloqueada, melhorias: p.melhorias, recordes: p.recordes } : null;
}
// Junta o progresso que veio do servidor com o deste aparelho: vale o maior de cada coisa. Devolve true se mudou algo.
export function juntarProgresso(d, nome, pr, reinicio, temporada) {
  const p = d.base.perfis[nome];
  if (!p || !pr || typeof pr !== 'object' || (pr.reinicio || 0) !== reinicio) return false;
  let mudou = false;
  const faseOk = k => /^([1-9]|10)$/.test(k);
  const desb = Math.max(1, Math.min(10, Math.floor(+pr.desbloqueada || 1)));
  if (desb > p.desbloqueada) { p.desbloqueada = desb; mudou = true; }
  for (const k in pr.melhorias || {}) {
    if (faseOk(k) && !p.melhorias[k] && ['energia', 'dano', 'tanque'].includes(pr.melhorias[k])) { p.melhorias[k] = pr.melhorias[k]; mudou = true; }
  }
  if ((pr.temporada || 1) === temporada && (p.temporada || 1) === temporada) {
    for (const k in pr.recordes || {}) {
      const r = pr.recordes[k];
      if (faseOk(k) && r && typeof r.pontos === 'number' && r.pontos > 0 && (!p.recordes[k] || r.pontos > p.recordes[k].pontos)) { p.recordes[k] = { ...r }; mudou = true; }
    }
  }
  if (mudou) { p.jaJogou = true; gravar(d); }
  return mudou;
}

// temporada nova do ranking (a dificuldade mudou): os recordes guardados deixam de valer
// Reinício geral: apaga todos os jogadores deste aparelho (nomes, fases, recordes e partidas). O som e os ajustes ficam.
export function conferirReinicio(d, numero) {
  if ((d.base.reinicio || 0) >= numero) return false;
  const tinha = Object.keys(d.base.perfis).length > 0 || !!d.base.herdado;
  d.base.perfis = {}; d.base.atual = null; d.base.herdado = null; d.base.rankCache = { lista: [], quando: 0 }; d.base.reinicio = numero;
  try { localStorage.removeItem(ANTIGA); } catch (e) { /* segue */ }
  gravar(d);
  return tinha;
}

// fases cujos recordes caem entre duas temporadas · null = todas
export function fasesQueMudaram(de, ate, lista) {
  const caem = new Set();
  for (let t = de + 1; t <= ate; t++) { const m = lista && lista[t]; if (!Array.isArray(m)) return null; for (const f of m) caem.add(String(f)); }
  return caem;
}
export function conferirTemporada(d, temporada, mudou_ = null) {
  let mudou = false;
  temporadaAtual = temporada;
  // Conserto (13/12/2026): jogador criado depois do último reinício nascia marcado como temporada 1 e perdia os
  // recordes ao abrir o jogo de novo. Todos os jogadores de hoje foram criados na temporada 3: só acerta a marca.
  if (!d.base.temporadaCerta) {
    if (temporada === 3 && (d.base.reinicio || 0) >= 3) for (const n in d.base.perfis) { if ((d.base.perfis[n].temporada || 1) < 3) { d.base.perfis[n].temporada = 3; mudou = true; } }
    d.base.temporadaCerta = true; mudou = true;
  }
  // só caem os recordes das fases que ficaram mais difíceis desde a temporada em que o jogador estava
  for (const n in d.base.perfis) {
    const p = d.base.perfis[n];
    if ((p.temporada || 1) >= temporada) continue;
    const caem = fasesQueMudaram(p.temporada || 1, temporada, mudou_);
    if (!caem) p.recordes = {};
    else { const rec = { ...(p.recordes || {}) }; for (const f of caem) delete rec[f]; p.recordes = rec; }
    p.enviado = 0; p.temporada = temporada; mudou = true;
  }
  if (mudou) gravar(d);
}

// recomeça do zero o jogador atual (o nome e os ajustes ficam; no ranking fica valendo a melhor pontuação já enviada)
export function novaPartida(d) {
  if (d.base.atual) { const v = d.base.perfis[d.base.atual]; d.base.perfis[d.base.atual] = Object.assign(perfilNovo(), { rank: v.rank, enviado: v.enviado, temporada: v.temporada, dono: v.dono }); }
  gravar(d);
  return d;
}

// Conta as melhorias escolhidas (uma por fase vencida; repetir a fase troca a escolha daquela fase).
export function contarMelhorias(d) {
  const c = { energia: 0, dano: 0, tanque: 0 };
  const m = d.melhorias || {};
  for (const k in m) { if (c[m[k]] !== undefined) c[m[k]]++; }
  return c;
}

// soma da melhor pontuação de cada fase
export function somaRecordes(r) { let t = 0; for (const k in r || {}) t += (r[k] && r[k].pontos) || 0; return t; }
export function totalPontos(d) { return somaRecordes(d.recordes); }
