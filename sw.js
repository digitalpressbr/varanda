// Guarda os jogos no tablet para funcionarem sem internet.
const CACHE = 'jogos-varanda-4a4e299da0';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-mascara.png', './capas/aviao.jpg', './capas/batalha.jpg', './capas/estrada.jpg', './capas/pesca.jpg', './capas/rio.jpg', './batalha/index.html', './batalha/css/jogo.css', './batalha/js/clima.js', './batalha/js/config.js', './batalha/js/controles.js', './batalha/js/instalar.js', './batalha/js/jogo.js', './batalha/js/modelos.js', './batalha/js/modelos2.js', './batalha/js/modelos3.js', './batalha/js/modelos4.js', './batalha/js/modelos5.js', './batalha/js/modelos6.js', './batalha/js/modelos7.js', './batalha/js/mundo.js', './batalha/js/ranking.js', './batalha/js/realista.js', './batalha/js/salvar.js', './batalha/js/som.js', './batalha/js/texturas.js', './batalha/vendor/three.core.min.js', './batalha/vendor/three.module.min.js', './batalha/img/digitalpress.png', './batalha/img/icone-192.png', './batalha/img/icone-512.png', './batalha/img/icone-mascara.png', './batalha/img/tex/camuflagem.jpg', './batalha/img/tex/casca.jpg', './batalha/img/tex/casca_pinho.jpg', './batalha/img/tex/ceu.jpg', './batalha/img/tex/chapa.jpg', './batalha/img/tex/grama.jpg', './batalha/img/tex/madeira.jpg', './batalha/img/tex/pedra.jpg', './batalha/img/tex/pedra_relevo.jpg', './batalha/img/tex/terra.jpg', './batalha/som/canhao.mp3', './batalha/som/canhao2.mp3', './batalha/som/escopeta.mp3', './batalha/som/estouro.mp3', './batalha/som/explosao.mp3', './batalha/som/motor.wav', './batalha/som/tiro1.mp3', './batalha/som/tiro2.mp3', './batalha/som/tiro3.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.indexOf('checar=') !== -1) return;
  if (!e.request.url.startsWith(self.location.origin)) return;   // ranking na internet: nunca guardar cópia   // teste de internet do botão Atualizar: vai direto à rede
  // Batalha na Floresta (pasta batalha/): tudo sai da cópia desta versão, para os arquivos nunca se misturarem com os de outra
  if (e.request.url.indexOf('/batalha/') !== -1) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })
      .then(r => r || (e.request.mode === 'navigate' ? c.match('./batalha/index.html') : null)).then(r => r || fetch(e.request))));
    return;
  }
  // a página do jogo: busca a versão nova na internet; sem internet, usa a guardada
  if (e.request.mode === 'navigate' || e.request.url.endsWith('/index.html')) {
    e.respondWith(fetch(e.request.url, { cache: 'no-store' }).then(resp => {
      if (!resp.ok) throw new Error('falhou');
      const copia = resp.clone(); caches.open(CACHE).then(c => c.put('./index.html', copia)); return resp;
    }).catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    const copia = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); return resp;
  }).catch(() => caches.match('./index.html'))));
});
