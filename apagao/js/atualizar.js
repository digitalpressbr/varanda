// Quem instala e guarda a cópia no aparelho é a Varanda (uma pasta acima). Aqui: procurar versão nova e recarregar
// uma vez, nunca no meio da partida.
let pode = () => true, dizer = () => {}, pendente = false, recarregou = false, ultima = 0;
const temSW = () => 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
const registro = () => navigator.serviceWorker.getRegistration().catch(() => null);
function recarregar() { if (recarregou) return; recarregou = true; dizer('Atualizando o jogo...'); setTimeout(() => location.reload(), 600); }
function verificar() {
  if (!temSW() || navigator.onLine === false || Date.now() - ultima < 120000) return;
  ultima = Date.now(); registro().then(r => r && r.update()).catch(() => {});
}
export function livre() { if (pendente && pode()) recarregar(); }
export async function agora() {
  dizer('Procurando versão nova...');
  const r = temSW() ? await registro() : null;
  if (!r) return recarregar();
  try { if (navigator.onLine === false || !(await fetch('../sw.js?checar=' + Date.now(), { cache: 'no-store' })).ok) throw 0; }
  catch (e) { return dizer('Sem internet. Ligue o Wi-Fi e toque de novo.'); }
  try { await r.update(); const nova = r.installing || r.waiting;
    if (nova) {
      dizer('Baixando a versão nova. Espere um pouco...', 120000);
      const ver = () => { if (nova.state === 'activated') recarregar(); if (nova.state === 'redundant') dizer('A internet está lenta. Toque em Atualizar de novo.'); };
      nova.addEventListener('statechange', ver); ver(); return;
    }
  } catch (e) { return dizer('Não deu certo. Toque em Atualizar de novo.'); }
  if (pendente) return recarregar();
  dizer('O jogo já está na versão mais nova.');
}
export const temNova = () => pendente;
let chegou = () => {};
export function iniciar(podeRecarregar, avisar, aoChegar = () => {}) {
  pode = podeRecarregar; dizer = avisar; chegou = aoChegar;
  if (!temSW()) return;
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!tinha) return; if (pode()) recarregar(); else { pendente = true; chegou(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(); });
  setInterval(verificar, 30 * 60000); verificar();
}
