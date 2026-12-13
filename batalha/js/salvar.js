// Progresso guardado no próprio aparelho (localStorage), um para cada jogador (nome).
// Cada jogador tem: fases liberadas, melhorias escolhidas e a partida em andamento (até qual checkpoint chegou).
const CHAVE = 'cameraman-floresta-v2', ANTIGA = 'cameraman-floresta-v1';

function perfilNovo() {
  return {
    desbloqueada: 1,           // maior fase liberada
    melhorias: {},             // { "1": "energia", "2": "dano", ... } uma escolha por fase vencida
    jaJogou: false,
    partida: null,             // partida em andamento: fase, checkpoint, vidas, munição, caixas já pegas...
    recordes: {},              // { "1": { pontos, tempo, estrelas } } melhor pontuação de cada fase
    rank: 'pendente',          // ranking online: 'pendente' (ainda não cadastrou) | 'ok' | 'ocupado' (o nome é de outro jogador)
    enviado: 0,                // total de pontos que já subiu para o ranking
    temporada: 1,              // temporada do ranking em que os recordes foram feitos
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
  ['desbloqueada', 'melhorias', 'jaJogou', 'partida', 'recordes', 'rank', 'enviado', 'temporada'].forEach(campoPerfil);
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

export function conferirTemporada(d, temporada) {
  let mudou = false;
  for (const n in d.base.perfis) { const p = d.base.perfis[n]; if ((p.temporada || 1) < temporada) { p.recordes = {}; p.enviado = 0; p.temporada = temporada; mudou = true; } }
  if (mudou) gravar(d);
}

// recomeça do zero o jogador atual (o nome e os ajustes ficam; no ranking fica valendo a melhor pontuação já enviada)
export function novaPartida(d) {
  if (d.base.atual) { const v = d.base.perfis[d.base.atual]; d.base.perfis[d.base.atual] = Object.assign(perfilNovo(), { rank: v.rank, enviado: v.enviado, temporada: v.temporada }); }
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
