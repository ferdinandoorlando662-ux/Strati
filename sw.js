// Prima la rete, così gli aggiornamenti arrivano subito; senza rete, l'ultima copia.
const C='strati-6',F=['./','app.js?v=6','claude.js?v=6','tabella.js?v=6','gabarito.woff2','icona-180.png','icona-192.png','manifest.webmanifest'];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('strati-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r}).catch(()=>caches.match(e.request).then(r=>r||Response.error())));
});
