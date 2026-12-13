// A Batalha na Floresta roda dentro do aplicativo Jogos da Varanda: quem instala e guarda a cópia no aparelho
// é a Varanda (a página dela, uma pasta acima). Aqui fica só a atualização: quando a Varanda baixa uma versão
// nova, o jogo recarrega uma vez, e nunca no meio da partida.
const $ = id => document.getElementById(id);
let podeAgora = () => true, pendente = false, recarregou = false, ultimaVerificacao = 0, avisoTimer = 0;

function avisar(txt, some = 0) {
  const el = $('avisoAtualizar'); if (!el) return;
  el.textContent = txt; el.classList.toggle('oculto', !txt);
  clearTimeout(avisoTimer);
  if (txt && some) avisoTimer = setTimeout(() => avisar(''), some);
}

function recarregar() {
  if (recarregou) return; recarregou = true;
  avisar('Atualizando o jogo...');
  setTimeout(() => location.reload(), 600);
}

const temSW = () => 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
// cópia guardada pela Varanda (no computador de desenvolvimento, aberto direto na pasta do jogo, não há nenhuma)
const registro = () => navigator.serviceWorker.getRegistration().catch(() => null);

function verificar(forcar) {
  if (!temSW() || navigator.onLine === false) return;
  if (!forcar && Date.now() - ultimaVerificacao < 120000) return;
  ultimaVerificacao = Date.now();
  registro().then(r => r && r.update()).catch(() => {});
}

async function atualizarAgora() {
  avisar('Procurando versão nova...');
  const r = temSW() ? await registro() : null;
  if (!r) { recarregar(); return; }                    // sem cópia guardada: basta carregar de novo
  try {
    if (navigator.onLine === false) throw new Error('sem rede');
    const resp = await fetch('../sw.js?checar=' + Date.now(), { cache: 'no-store' });
    if (!resp.ok) throw new Error('falhou');
  } catch (e) { avisar('Sem internet. Ligue o Wi-Fi e toque de novo.', 5000); return; }
  try {
    await r.update();
    if (r.installing || r.waiting) {
      avisar('Baixando a versão nova...');
      setTimeout(recarregar, 20000);          // se demorar demais, recarrega assim mesmo
      return;
    }
  } catch (e) {}
  avisar('O jogo já está na versão mais nova.', 4000);
}

// opc.podeRecarregar(): diz se dá para recarregar agora (no meio da partida, espera voltar ao menu)
export function iniciar(opc) {
  podeAgora = opc.podeRecarregar;
  const bt = $('btAtualizar');
  if (bt) bt.addEventListener('click', atualizarAgora);
  if (!temSW()) return;
  const tinhaVersao = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaVersao) return;                  // primeira vez que o jogo é guardado no aparelho: nada a recarregar
    if (podeAgora()) recarregar(); else pendente = true;
  });
  verificar(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(false); });
  addEventListener('online', () => verificar(true));
}

// chamado toda vez que o jogador volta ao menu
export function aoVoltarMenu() {
  if (pendente) recarregar(); else verificar(false);
}
