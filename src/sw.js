// Guarda o painel no celular para funcionar sem internet.
// __VERSAO__ é trocado pelo scripts/montar-site.py a cada publicação,
// e isso faz o celular baixar a versão nova e apagar a antiga.
const CACHE = 'megasena-stats-__VERSAO__';
const ARQUIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icone.svg',
  'icone-180.png',
  'icone-192.png',
  'icone-512.png',
  'icone-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// A página tenta a internet primeiro, para pegar dados novos, e usa a cópia guardada se estiver offline.
// Os outros arquivos usam a cópia guardada primeiro.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // O bolão só faz sentido com internet, e não pode ocupar o lugar do painel na cópia guardada.
  if (new URL(req.url).pathname.endsWith('/bolao.html')) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put('index.html', copia));
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }
  e.respondWith(caches.match(req).then((achou) => achou || fetch(req)));
});
