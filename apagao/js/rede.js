// Fala com o servidor (duelo) ou joga sozinho no próprio aparelho (treino). As duas formas usam as mesmas regras.
import * as M from './motor.js';
const URL_ = 'https://hadbqjgfqfokutltiqra.supabase.co/functions/v1/apagao';
const CHAVE_PUB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZGJxamdmcWZva3V0bHRpcXJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NTQyMTMsImV4cCI6MjEwNTAzMDIxM30.LnEtw-GTzmjioatG0O1VVztxkhVs8szXCgpJFt1ef0w';
const G = 'apagao.partidas';
// partidas guardadas neste aparelho, a mais recente primeiro: { codigo, chave, treino, estado, info, quando }
export const guardadas = () => { try { return JSON.parse(localStorage.getItem(G)) || []; } catch (e) { return []; } };
const gravar = l => localStorage.setItem(G, JSON.stringify(l.slice(0, 8)));
try { const velha = JSON.parse(localStorage.getItem('apagao.partida')); if (velha && velha.codigo) gravar([velha, ...guardadas().filter(x => x.codigo !== velha.codigo)]); localStorage.removeItem('apagao.partida'); } catch (e) {}   // formato da 1ª versão
let p = null;                          // a que está aberta
const salvar = () => { p.quando = Date.now(); gravar([p, ...guardadas().filter(x => x.codigo !== p.codigo)]); };
export const abrir = codigo => { p = guardadas().find(x => x.codigo === codigo) || null; return p; };
export const anotar = info => { if (p) { p.info = info; salvar(); } };
export const esquecer = codigo => { gravar(guardadas().filter(x => x.codigo !== codigo)); ['marcas', 'rascunho', 'notas', 'alfinetes', 'licoes'].forEach(k => localStorage.removeItem(`apagao.${k}.${codigo}`)); if (p && p.codigo === codigo) p = null; };
export const treino = () => !!(p && p.treino);

async function servidor(corpo) {
  let r;
  const corte = new AbortController(), t = setTimeout(() => corte.abort(), 15000);
  try { r = await fetch(URL_, { method: 'POST', signal: corte.signal, headers: { apikey: CHAVE_PUB, Authorization: 'Bearer ' + CHAVE_PUB, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); }
  catch (e) { throw Object.assign(new Error('Sem internet. A partida está guardada.'), { rede: true }); }
  finally { clearTimeout(t); }
  const j = await r.json().catch(() => ({ erro: 'O servidor não respondeu. Tente de novo.' }));
  if (j.erro) throw Object.assign(new Error(j.erro), { regra: j.regra, rede: !j.regra });
  return j;
}
export async function criar(nome, detetive, nivel) { const r = await servidor({ op: 'criar', nome, detetive, nivel }); p = { codigo: r.codigo, chave: r.chave }; salvar(); return r; }
export async function entrar(codigo, nome, detetive) {
  const minha = guardadas().find(x => x.codigo === codigo), antes = minha ? minha.chave : undefined;
  const r = await servidor({ op: 'entrar', codigo, nome, detetive, chave: antes }); p = { codigo, chave: r.chave || antes }; salvar(); return r;
}
export function comecarTreino(nome, detetive, nivel) {
  const e = M.criarPartida('SOLO', nome, detetive, nivel); M.entrar(e, 'Casarão', detetive === 'aurora' ? 'tobias' : 'aurora');
  M.armar(e, 0, M.sortearCrime()); M.armar(e, 1, M.sortearCrime()); esquecer('SOLO'); p = { codigo: 'SOLO', treino: true, estado: e, versao: 1 }; salvar();
  return { versao: 1, visao: M.visao(e, 0) };
}
export async function jogar(op, dados = {}) {
  if (!p.treino) return servidor({ op, codigo: p.codigo, chave: p.chave, ...dados });
  const e = p.estado; let resultado = null;
  if (op === 'agir') resultado = M.agir(e, 0, dados.acao);
  if (op === 'acusar') resultado = M.acusar(e, 0, dados.acusacao);
  if (op === 'confirmar') M.confirmar(e, 0);
  if (op === 'desistir') M.desistir(e, 0);
  if (e.fase === 'investigar' && e.jogadores[0].confirmou) M.confirmar(e, 1);          // no treino o casarão só deixa o tempo passar
  if (e.fase === 'final' && e.jogadores[0].final && !e.jogadores[1].final) {
    const c = e.jogadores[0].caso, dif = (l, x) => l.find(y => y !== x);
    M.acusar(e, 1, { culpado: dif(M.SUSPEITOS, c.culpado), arma: dif(M.ARMAS, c.arma), motivo: dif(M.MOTIVOS, c.motivo), lugar: dif(M.LUGARES, c.lugar) });
  }
  p.versao++; salvar(); return { versao: p.versao, resultado, visao: M.visao(e, 0) };
}
// jogadores: a lista vem do servidor e fica guardada para quando faltar internet
export const nomes = () => servidor({ op: 'nomes' }).then(r => r.nomes || []);
export const cadastrar = (nome, detetive, novo) => servidor({ op: 'cadastrar', nome, detetive, novo });
