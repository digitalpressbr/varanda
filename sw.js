// Guarda os jogos no tablet para funcionarem sem internet.
const CACHE = 'jogos-varanda-9ad84a2faa';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-mascara.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.indexOf('checar=') !== -1) return;
  if (!e.request.url.startsWith(self.location.origin)) return;   // ranking na internet: nunca guardar cópia   // teste de internet do botão Atualizar: vai direto à rede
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
