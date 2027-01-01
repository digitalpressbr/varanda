// Vídeo que ensina a jogar. Baixa uma vez, fica guardado no aparelho e escolhe o formato em pé ou deitado
const ARQ = em => `video/tutorial-3-${em}.mp4`, jeito = () => innerWidth > innerHeight ? 'deitado' : 'em-pe';
const guardado = {}; let corte = null;
async function pega(em, conta) {
  if (guardado[em]) return guardado[em];
  corte = new AbortController(); const r = await fetch(ARQ(em), { signal: corte.signal }); if (!r.ok) throw new Error('sem vídeo');
  const todo = +r.headers.get('content-length') || 0, l = r.body.getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); n += value.length; if (todo) conta(Math.min(99, Math.round(n / todo * 100))); }
  return (guardado[em] = URL.createObjectURL(new Blob(partes, { type: 'video/mp4' })));
}
// botoes: html de quando acaba. acabou: avisa quem chamou
export async function abrir(botoes, topo, acabou) {
  fechar(); const c = document.createElement('div'); c.id = 'video'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Vídeo: como jogar');
  c.innerHTML = `${topo}<div class="abrindo">Abrindo o vídeo...</div><video class="oculto" playsinline controls controlslist="nodownload noplaybackrate" disablepictureinpicture></video><div class="fimVideo oculto">${botoes}</div>`; document.body.append(c);
  const v = c.querySelector('video'), a = c.querySelector('.abrindo'), f = c.querySelector('.fimVideo'); let em = jeito(), vez = 0;
  const poe = async (t, toca) => {
    const eu = ++vez; try { const u = await pega(em, p => { a.textContent = `Abrindo o vídeo: ${p}%`; }); if (eu !== vez || !c.isConnected) return; v.src = u; if (t) v.currentTime = t; a.classList.add('oculto'); v.classList.remove('oculto'); if (toca) await v.play().catch(() => {}); }
    catch (e) { if (eu === vez && c.isConnected && e.name !== 'AbortError') a.textContent = 'Para ver o vídeo pela primeira vez, ligue a internet. Depois ele fica guardado.'; }
  };
  v.addEventListener('ended', () => { f.classList.remove('oculto'); acabou && acabou(); }); v.addEventListener('play', () => f.classList.add('oculto'));
  c._gira = () => { if (jeito() === em) return; em = jeito(); const t = v.currentTime, toca = !v.paused && !v.ended; if (corte) corte.abort(); poe(t, toca || !v.src); }; addEventListener('resize', c._gira);
  c._some = () => { if (document.hidden) v.pause(); }; document.addEventListener('visibilitychange', c._some);
  c._denovo = () => { v.currentTime = 0; v.play().catch(() => {}); };
  await poe(0, true);
}
export const deNovo = () => { const c = document.getElementById('video'); if (c) c._denovo(); };
export function fechar() { const c = document.getElementById('video'); if (!c) return false; if (corte) corte.abort(); c.querySelector('video').pause(); removeEventListener('resize', c._gira); document.removeEventListener('visibilitychange', c._some); c.remove(); return true; }
