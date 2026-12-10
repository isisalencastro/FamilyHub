// Rede primeiro: no tailnet é rápido e garante a versão nova. O cache só abre o app sem conexão, para ele mostrar o aviso.
// A API nunca passa por aqui. O endereço /sw.js não muda: é assim que uma versão nova
// toma o lugar da antiga nos celulares.
const CACHE = "familyhub-1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  const chave = e.request.mode === "navigate" ? "/" : url.pathname; // toda tela é o mesmo index.html
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(cache.put(chave, r.clone()));
      return r;
    } catch {
      return (await cache.match(chave)) ?? Response.error();
    }
  })());
});
