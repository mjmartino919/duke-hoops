// Keeps the app itself available offline. Scores are always fetched fresh.
const V='dh-20', SHELL=['./','index.html','app.css','theme.css','splash.css','splash.js','fonts/libre-franklin.woff2','fonts/newsreader.woff2','app.js','manifest.webmanifest','icons/icon-192.png','icons/icon-180.png','icons/duke.png','icons/nba.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
  const key=e.request.url.split(/[?#]/)[0];
  // no-cache: check with the server every time, so an update never mixes old and new files
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{ if(r.ok){ const c=r.clone(); e.waitUntil(caches.open(V).then(x=>x.put(key,c))); } return r; })
    .catch(()=>caches.match(key).then(r=>r||Response.error())));
});
