// O Apagão da Meia-Noite: regras do jogo. O mesmo arquivo roda no celular (para acender só o que pode)
// e no servidor (que confere tudo de novo). Nada aqui depende de tela nem de internet.

export const SUSPEITOS = ['violeta', 'icaro', 'celeste', 'benicio', 'lorena', 'nina', 'dante', 'ramiro'];
export const ARMAS = ['taca', 'faca', 'tesoura', 'remo', 'estatueta', 'peso', 'revolver'];
export const MOTIVOS = ['heranca', 'ciume', 'divida', 'vinganca', 'segredo', 'inveja'];
export const DETETIVES = ['aurora', 'tobias'];
export const PASSAGENS = {
  sala: ['cozinha', 'relogios', 'estufa'],
  cozinha: ['sala', 'adega'],
  adega: ['cozinha', 'garagem'],
  garagem: ['adega', 'estufa'],
  estufa: ['sala', 'garagem', 'revelacao'],
  relogios: ['sala', 'sotao', 'revelacao'],
  sotao: ['relogios', 'revelacao'],
  revelacao: ['relogios', 'sotao', 'estufa'],
};
export const LUGARES = Object.keys(PASSAGENS);
export const MINUTOS = 7, MINUTOS_CRIME = [3, 4, 5], MIN_LUGARES = 4;
export const RODADAS = 12;
// nível da partida: fichas por rodada, quantas vezes pode acusar e se a acusação errada diz quantos itens estavam certos
export const NIVEIS = {
  easy: { nome: 'Easy', fichas: 5, acusacoes: 3, conta: true },
  medium: { nome: 'Medium', fichas: 4, acusacoes: 2, conta: false },
  hard: { nome: 'Hard', fichas: 3, acusacoes: 1, conta: false },
};
const SEM_NIVEL = { nome: '', fichas: 3, acusacoes: 2, conta: false };         // partidas de antes dos níveis
export const regra = x => (x && Object.hasOwn(NIVEIS, x.nivel || '') ? NIVEIS[x.nivel] : SEM_NIVEL);
export const CUSTO = { andar: 1, vasculhar: 1, escutar: 1, interrogar: 2 };

const sorteia = (l, rng) => l[Math.floor(rng() * l.length)];
const embaralha = (l, rng) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const erro = m => { const e = new Error(m); e.regra = true; return e; };

// distância até a sala em passos
export const DIST_SALA = (() => {
  const d = { sala: 0 }, fila = ['sala'];
  while (fila.length) { const a = fila.shift(); for (const b of PASSAGENS[a]) if (!(b in d)) { d[b] = d[a] + 1; fila.push(b); } }
  return d;
})();

// lugares que podem ser o próximo minuto do roteiro (fica ou vai ao vizinho, e ainda dá tempo de voltar à sala)
export function proximosDoRoteiro(roteiro) {
  const m = roteiro.length + 1;
  if (m > MINUTOS) return [];
  const base = m === 1 ? LUGARES : [roteiro[m - 2], ...PASSAGENS[roteiro[m - 2]]];
  return base.filter(l => DIST_SALA[l] <= MINUTOS - m && cabe([...roteiro, l]));
}
// ainda dá para completar o roteiro passando pelo mínimo de lugares?
function cabe(r) {
  if (r.length === MINUTOS) return r[MINUTOS - 1] === 'sala' && new Set(r).size >= MIN_LUGARES;
  const a = r[r.length - 1];
  if (DIST_SALA[a] > MINUTOS - r.length) return false;
  return [a, ...PASSAGENS[a]].some(l => cabe([...r, l]));
}
export function minutosPossiveis(roteiro) {
  return MINUTOS_CRIME.filter(m => roteiro[m - 1] !== 'sala' && ondeLargar(roteiro, m).length > 0);
}
export function ondeLargar(roteiro, minuto) {
  return [...new Set(roteiro.slice(minuto))].filter(l => l !== roteiro[minuto - 1]);
}
export const mentirasPossiveis = (roteiro, minuto) => LUGARES.filter(l => l !== roteiro[minuto - 1]);

// devolve '' se o crime está dentro das regras, ou a frase que explica o que falta
export function conferirCrime(c) {
  if (!c || !SUSPEITOS.includes(c.culpado)) return 'Escolha o culpado.';
  if (!ARMAS.includes(c.arma)) return 'Escolha a arma.';
  if (!MOTIVOS.includes(c.motivo)) return 'Escolha o motivo.';
  const r = c.roteiro;
  if (!Array.isArray(r) || r.length !== MINUTOS || r.some(l => !LUGARES.includes(l))) return 'Complete os 7 minutos do roteiro.';
  for (let i = 1; i < MINUTOS; i++) if (r[i] !== r[i - 1] && !PASSAGENS[r[i - 1]].includes(r[i])) return 'Não existe passagem entre esses dois lugares.';
  if (r[MINUTOS - 1] !== 'sala') return 'No último minuto o culpado precisa estar na sala.';
  if (new Set(r).size < MIN_LUGARES) return 'O culpado precisa passar por pelo menos 4 lugares.';
  if (!MINUTOS_CRIME.includes(c.minuto)) return 'O crime acontece no minuto 3, 4 ou 5.';
  if (r[c.minuto - 1] === 'sala') return 'O crime não pode ser na sala.';
  if (!ondeLargar(r, c.minuto).includes(c.largou)) return 'A arma fica em um lugar por onde ele passou depois do crime.';
  if (!Array.isArray(c.papeis) || c.papeis.length !== 2 || c.papeis.some(l => !LUGARES.includes(l))) return 'Esconda as duas metades do papel.';
  if (c.papeis[0] === c.papeis[1]) return 'Esconda cada metade em um lugar diferente.';
  if (!LUGARES.includes(c.mentira)) return 'Escolha a mentira do culpado.';
  if (c.mentira === r[c.minuto - 1]) return 'A mentira não pode ser o lugar do crime.';
  return '';
}

// o que um suspeito responde sobre um minuto
export function depoimento(c, quem, minuto) {
  if (quem === c.culpado && minuto === c.minuto) return { lugar: c.mentira, viu: [] };
  const todos = { ...c.inocentes, [c.culpado]: c.roteiro };
  const lugar = todos[quem][minuto - 1];
  const viu = SUSPEITOS.filter(s => s !== quem && todos[s][minuto - 1] === lugar);
  return { lugar, viu };
}

// quem poderia ser o mentiroso, com todos os depoimentos na mão. O caso só vale se sobrar um.
export function culpadosPossiveis(c) {
  const dep = m => Object.fromEntries(SUSPEITOS.map(s => [s, depoimento(c, s, m)]));
  const porMinuto = Array.from({ length: MINUTOS }, (_, i) => dep(i + 1));
  return SUSPEITOS.filter(x => porMinuto.every((d, i) => {
    const lista = i + 1 === c.minuto ? SUSPEITOS.filter(s => s !== x) : SUSPEITOS;
    return lista.every(a => lista.every(b => a === b || (d[a].lugar === d[b].lugar) === d[a].viu.includes(b)));
  }));
}

function passeio(fixo, minutoFixo, proibido, minutoProibido, rng) {
  for (let t = 0; t < 400; t++) {
    const r = Array(MINUTOS);
    const m0 = minutoFixo || MINUTOS;
    r[m0 - 1] = fixo || 'sala';
    for (let m = m0 - 1; m >= 1; m--) r[m - 1] = sorteia([r[m], ...PASSAGENS[r[m]]], rng);
    for (let m = m0 + 1; m <= MINUTOS; m++) {
      const op = [r[m - 2], ...PASSAGENS[r[m - 2]]].filter(l => DIST_SALA[l] <= MINUTOS - m);
      if (!op.length) break;
      r[m - 1] = sorteia(op, rng);
    }
    if (r[MINUTOS - 1] !== 'sala' || r.includes(undefined)) continue;
    if (r[minutoProibido - 1] === proibido) continue;
    return r;
  }
  return null;
}

// completa o caso: roteiro dos inocentes, onde cada um está agora e o que diz cada metade do papel
export function completarCaso(crime, rng = Math.random) {
  const falta = conferirCrime(crime); if (falta) throw erro(falta);
  const c = {
    culpado: crime.culpado, arma: crime.arma, motivo: crime.motivo, roteiro: crime.roteiro.slice(), minuto: crime.minuto,
    largou: crime.largou, papeis: crime.papeis.slice(), mentira: crime.mentira, lugar: crime.roteiro[crime.minuto - 1],
  };
  const outros = MOTIVOS.filter(m => m !== c.motivo);
  for (let t = 0; t < 500; t++) {
    const ino = embaralha(SUSPEITOS.filter(s => s !== c.culpado), rng);
    c.inocentes = {};
    let ok = true;
    ino.forEach((s, i) => {                       // dois inocentes estavam onde o culpado diz que estava
      const r = i < 2 ? passeio(c.mentira, c.minuto, c.lugar, c.minuto, rng) : passeio(null, 0, c.lugar, c.minuto, rng);
      if (!r) ok = false; c.inocentes[s] = r;
    });
    if (!ok) continue;
    const p = culpadosPossiveis(c);
    if (p.length !== 1 || p[0] !== c.culpado) continue;
    const o = embaralha(outros, rng);
    c.pistas = [embaralha([c.motivo, o[0], o[1]], rng), embaralha([c.motivo, o[2], o[3]], rng)];   // só o motivo certo aparece nas duas
    c.agora = Object.fromEntries(embaralha(LUGARES, rng).map((l, i) => [l, SUSPEITOS[i]]));
    const passou = embaralha([...new Set(c.roteiro)].filter(l => l !== 'sala'), rng);           // quatro inocentes ouviram barulho por onde o culpado passou
    c.palpites = Object.fromEntries(embaralha(ino, rng).map((s, i) => [s, i < 4 ? passou[i % passou.length] : ''])); c.palpites[c.culpado] = '';
    return c;
  }
  throw erro('Não deu para fechar este crime. Mude a mentira do culpado.');
}

export function sortearCrime(rng = Math.random) {
  const c = { culpado: sorteia(SUSPEITOS, rng), arma: sorteia(ARMAS, rng), motivo: sorteia(MOTIVOS, rng) };
  do { c.roteiro = []; while (c.roteiro.length < MINUTOS) c.roteiro.push(sorteia(proximosDoRoteiro(c.roteiro), rng)); } while (!minutosPossiveis(c.roteiro).length);
  c.minuto = sorteia(minutosPossiveis(c.roteiro), rng);
  c.largou = sorteia(ondeLargar(c.roteiro, c.minuto), rng);
  c.papeis = embaralha(LUGARES, rng).slice(0, 2);
  c.mentira = sorteia(mentirasPossiveis(c.roteiro, c.minuto), rng);
  return c;
}

// ---------- partida ----------
const novoJogador = (nome, detetive) => ({ nome, detetive, caso: null, pos: 'sala', fichas: 0, gastas: 0, acoes: [], acusacoes: [], confirmou: false, final: null, certo: 0 });
function lerNome(n) { n = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 20); if (n.length < 2) throw erro('Escreva seu nome.'); return n; }
const lerDetetive = d => { if (!DETETIVES.includes(d)) throw erro('Escolha seu detetive.'); return d; };

export function criarPartida(codigo, nome, detetive, nivel) {
  if (nivel && !Object.hasOwn(NIVEIS, nivel)) throw erro('Escolha o nível.');
  return { codigo, nivel: nivel || '', fase: 'esperando', rodada: 0, jogadores: [novoJogador(lerNome(nome), lerDetetive(detetive))], fim: null };
}
export function entrar(e, nome, detetive) {
  if (e.fase !== 'esperando') throw erro('Essa partida já tem dois jogadores.');
  nome = lerNome(nome);
  if (nome.toLowerCase() === e.jogadores[0].nome.toLowerCase()) throw erro('Use um nome diferente do seu rival.');
  e.jogadores.push(novoJogador(nome, lerDetetive(detetive))); e.fase = 'armar';
}
export function armar(e, i, crime, rng) {
  if (e.fase !== 'armar') throw erro('Agora não é hora de armar o crime.');
  if (e.jogadores[i].caso) throw erro('Seu crime já foi confirmado e não muda mais.');
  e.jogadores[i].caso = completarCaso(crime, rng);
  if (e.jogadores.every(j => j.caso)) { e.fase = 'investigar'; novaRodada(e, 1); }
}
function novaRodada(e, n) { e.rodada = n; for (const j of e.jogadores) { j.fichas = regra(e).fichas; j.confirmou = false; } }

// lugares por onde o culpado passou depois do crime: ali ficam pegadas
export const comPegadas = c => [...new Set(c.roteiro.slice(c.minuto))].filter(l => l !== c.lugar);

const chave = a => [a.tipo, a.lugar || '', a.quem || '', a.minuto || ''].join('|');
// '' se a ação pode ser feita agora, ou o motivo de estar bloqueada
export function bloqueio(v, a) {        // v = { fase, confirmou, fichas, pos, agora, acoes }
  if (v.fase !== 'investigar') return 'A investigação não está aberta agora.';
  if (v.confirmou) return 'Você já fechou esta rodada. Espere o rival.';
  if (!(a.tipo in CUSTO)) return 'Essa jogada não existe.';
  if (a.tipo === 'andar') {
    if (a.lugar === v.pos) return 'Você já está aqui.';
    if (!LUGARES.includes(a.lugar) || !PASSAGENS[v.pos].includes(a.lugar)) return 'Não tem passagem direta daqui para lá.';
  }
  if (a.tipo === 'interrogar') {
    if (!SUSPEITOS.includes(a.quem) || v.agora[v.pos] !== a.quem) return 'Essa pessoa está em outro lugar.';
    if (!(Number.isInteger(a.minuto) && a.minuto >= 1 && a.minuto <= MINUTOS)) return 'Escolha o minuto da pergunta.';
  }
  if (a.tipo !== 'andar' && v.acoes.some(x => chave(x) === chave({ ...a, lugar: v.pos }))) return 'Você já fez isso. A resposta está no caderno.';
  if (v.fichas < CUSTO[a.tipo]) return CUSTO[a.tipo] === 2 ? 'Interrogar gasta 2 fichas.' : 'Suas fichas desta rodada acabaram.';
  return '';
}
const rival = (e, i) => e.jogadores[1 - i];

export function agir(e, i, a) {
  const j = e.jogadores[i], c = rival(e, i).caso;
  const b = bloqueio({ fase: e.fase, confirmou: j.confirmou, fichas: j.fichas, pos: j.pos, agora: c && c.agora, acoes: j.acoes }, a);
  if (b) throw erro(b);
  j.fichas -= CUSTO[a.tipo]; j.gastas += CUSTO[a.tipo];
  const reg = { tipo: a.tipo, rodada: e.rodada, lugar: a.tipo === 'andar' ? a.lugar : j.pos };
  if (a.tipo === 'andar') j.pos = a.lugar;
  if (a.tipo === 'vasculhar') {
    const r = reg.r = {};
    if (c.lugar === j.pos) r.crime = c.minuto;                 // o relógio de Otávio parou na hora do crime
    if (c.largou === j.pos) r.arma = c.arma;
    const p = c.papeis.indexOf(j.pos); if (p >= 0) r.papel = c.pistas[p];
    if (comPegadas(c).includes(j.pos)) r.pegadas = true;
  }
  if (a.tipo === 'escutar') reg.r = { minutos: c.roteiro.map((l, k) => (l === j.pos ? k + 1 : 0)).filter(Boolean) };
  if (a.tipo === 'interrogar') { reg.quem = a.quem; reg.minuto = a.minuto; reg.r = depoimento(c, a.quem, a.minuto);
    if (c.palpites && !j.acoes.some(x => x.quem === a.quem)) reg.r.ouviu = c.palpites[a.quem]; }                 // na primeira conversa conta também o que ouviu
  j.acoes.push(reg);
  return reg;
}
export function confirmar(e, i) {
  if (e.fase !== 'investigar') throw erro('A investigação não está aberta agora.');
  const j = e.jogadores[i];
  if (j.confirmou) throw erro('Você já fechou esta rodada. Espere o rival.');
  j.confirmou = true; fecharRodada(e);
}
export function acertos(c, a) { return ['culpado', 'arma', 'motivo', 'lugar'].filter(k => a[k] === c[k]).length; }
function lerAcusacao(a) {
  if (!a || !SUSPEITOS.includes(a.culpado) || !ARMAS.includes(a.arma) || !MOTIVOS.includes(a.motivo) || !LUGARES.includes(a.lugar)) throw erro('Complete a acusação: quem, com quê, por quê e onde.');
  return { culpado: a.culpado, arma: a.arma, motivo: a.motivo, lugar: a.lugar };
}
export function acusar(e, i, dados) {
  const j = e.jogadores[i], c = e.jogadores.length > 1 && rival(e, i).caso;
  if (e.fase === 'final') {
    if (j.final) throw erro('Sua acusação final já foi enviada.');
    j.final = lerAcusacao(dados); j.certo = acertos(c, j.final);
    if (e.jogadores.every(x => x.final)) decidirAmanhecer(e);
    return { enviada: true };
  }
  if (e.fase !== 'investigar') throw erro('Agora não é hora de acusar.');
  if (j.confirmou) throw erro('Você já fechou esta rodada. Espere o rival.');
  if (j.fichas < regra(e).fichas) throw erro('A acusação só vale no começo da rodada.');
  const a = lerAcusacao(dados);
  const n = acertos(c, a); a.rodada = e.rodada; a.certo = n === 4; if (regra(e).conta) a.acertos = n;
  j.acusacoes.push(a); j.fichas = 0; j.confirmou = true;
  fecharRodada(e);
  return { certo: a.certo, acertos: a.acertos };
}
function fecharRodada(e) {
  if (!e.jogadores.every(j => j.confirmou)) return;
  const certo = e.jogadores.map(j => j.acusacoes.some(a => a.certo));
  const fora = e.jogadores.map(j => !j.acusacoes.some(a => a.certo) && j.acusacoes.length >= regra(e).acusacoes);
  if (certo[0] && certo[1]) return terminar(e, menosFichas(e), 'resolveu', [true, true]);
  if (certo[0] || certo[1]) return terminar(e, certo[0] ? 0 : 1, 'resolveu', certo);
  if (fora[0] && fora[1]) return terminar(e, -1, 'errou', [false, false]);
  if (fora[0] || fora[1]) return terminar(e, fora[0] ? 1 : 0, 'errou', [false, false]);
  if (e.rodada >= RODADAS) { e.fase = 'final'; return; }
  novaRodada(e, e.rodada + 1);
}
const menosFichas = e => { const [a, b] = e.jogadores.map(j => j.gastas); return a === b ? -1 : a < b ? 0 : 1; };
function decidirAmanhecer(e) {
  const [a, b] = e.jogadores.map(j => j.certo);
  terminar(e, a === b ? menosFichas(e) : a > b ? 0 : 1, 'amanheceu', [a === 4, b === 4]);
}
export function desistir(e, i) {
  if (e.fase === 'fim') throw erro('A partida já terminou.');
  terminar(e, e.jogadores.length > 1 ? 1 - i : -1, 'desistiu', [false, false]);
}
// presos[i]: o jogador i levou preso o culpado do caso que investigou
function terminar(e, vencedor, como, presos) { e.fase = 'fim'; e.fim = { vencedor, como, presos }; }

// o que o celular do jogador i pode saber. O crime que o rival armou só aparece quando a partida termina.
export function visao(e, i) {
  const j = e.jogadores[i], r = e.jogadores[1 - i] || null;
  return {
    codigo: e.codigo, nivel: e.nivel || '', fase: e.fase, rodada: e.rodada, eu: i,
    nome: j.nome, detetive: j.detetive, pos: j.pos, fichas: j.fichas, gastas: j.gastas, confirmou: j.confirmou, acoes: j.acoes,
    acusacoes: j.acusacoes, final: j.final, meuCrime: j.caso && resumo(j.caso),
    agora: (e.fase === 'investigar' || e.fase === 'final' || e.fase === 'fim') && r && r.caso ? r.caso.agora : null,
    rival: r && { nome: r.nome, detetive: r.detetive, armou: !!r.caso, confirmou: r.confirmou, acusacoes: r.acusacoes.length, final: !!r.final },
    fim: e.fim && { ...e.fim, casoRival: r && r.caso ? resumo(r.caso) : null, certos: e.jogadores.map(x => x.certo), gastas: e.jogadores.map(x => x.gastas) },
  };
}
const resumo = c => ({ culpado: c.culpado, arma: c.arma, motivo: c.motivo, roteiro: c.roteiro, minuto: c.minuto, largou: c.largou, papeis: c.papeis, mentira: c.mentira, lugar: c.lugar });
