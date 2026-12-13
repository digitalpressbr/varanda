// Ranking online do jogo (Supabase, mesmo projeto dos Jogos da Varanda). A partida não depende dele:
// sem internet o jogo roda igual e os pontos sobem quando a internet voltar.
// Nome único no jogo inteiro: o servidor guarda, para cada nome, o código do aparelho que cadastrou.
const URL_BASE = 'https://hadbqjgfqfokutltiqra.supabase.co/rest/v1/rpc/';
const CHAVE_PUBLICA = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZGJxamdmcWZva3V0bHRpcXJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NTQyMTMsImV4cCI6MjEwNTAzMDIxM30.LnEtw-GTzmjioatG0O1VVztxkhVs8szXCgpJFt1ef0w';       // chave pública (anon): só chama as funções bf_ do servidor

async function chamar(funcao, dadosEnvio) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(URL_BASE + funcao, {
      method: 'POST', signal: ctl.signal, cache: 'no-store',
      headers: { apikey: CHAVE_PUBLICA, Authorization: 'Bearer ' + CHAVE_PUBLICA, 'Content-Type': 'application/json' },
      body: JSON.stringify(dadosEnvio || {}),
    });
    if (!r.ok) throw new Error('recusado ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// 'ok' (nome novo ou já deste aparelho) · 'existe' (é de outro jogador) · 'invalido' · 'semrede'
export async function cadastrar(nome, dono) {
  try { const r = await chamar('bf_cadastrar', { p_nome: nome, p_dono: dono }); return r === 'ok' || r === 'existe' ? r : 'invalido'; }
  catch (e) { return 'semrede'; }
}
// posição no ranking (1, 2, 3...) · 0 = não gravou · -1 = o nome é de outro jogador · null = sem internet
export async function enviar(nome, dono, pontos, fases, temporada) {
  try { return await chamar('bf_enviar', { p_nome: nome, p_dono: dono, p_pontos: pontos, p_fases: fases, p_temporada: temporada }); }
  catch (e) { return null; }
}
// lista dos melhores [{ pos, nome, pontos, fases }] ou null sem internet
export async function ver() {
  try { const r = await chamar('bf_ver'); return Array.isArray(r) ? r.map(l => ({ pos: l.pos, nome: l.nome, pontos: l.pontos, fases: l.fases })) : null; }
  catch (e) { return null; }
}
// jogador que já tem esse nome: { nome, dono, pontos, fases, progresso } · false = o nome não existe · null = sem internet
export async function entrar(nome) {
  try { const r = await chamar('bf_entrar', { p_nome: nome }); return r && r.nome ? r : false; }
  catch (e) { return null; }
}
// guarda junto do nome as fases liberadas, as melhorias e os recordes · true = guardou · null = sem internet
export async function guardar(nome, dono, progresso) {
  try { return (await chamar('bf_guardar', { p_nome: nome, p_dono: dono, p_progresso: progresso })) === true; }
  catch (e) { return null; }
}
// nomes de todos os jogadores [{ nome, pontos, fases }] para a lista "Toque no seu nome", ou null sem internet
export async function nomes() {
  try { const r = await chamar('bf_nomes'); return Array.isArray(r) ? r.map(l => ({ nome: String(l.nome || ''), pontos: l.pontos || 0, fases: l.fases || 0 })).filter(l => l.nome) : null; }
  catch (e) { return null; }
}
