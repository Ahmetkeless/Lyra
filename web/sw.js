// Lyra web 11.0.0: dosyalar cihazda durur, yeni sürüm arka planda tek parça iner
const P='lyra-w2-',V=P+'aeada5ec4a',CORE=['./','style.css?v=aeada5ec4a','js/lyra.js?v=aeada5ec4a','manifest.webmanifest','icon-180.png','icon-192.png','fonts/manrope-latin-ext-wght-normal.woff2','fonts/manrope-latin-wght-normal.woff2','fonts/outfit-latin-ext-wght-normal.woff2','fonts/outfit-latin-wght-normal.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
e.respondWith(caches.open(V).then(async c=>{const m=r.mode==='navigate'?await c.match('./'):await c.match(r);if(m)return m;const n=await fetch(r);if(n.ok&&n.status===200)c.put(r,n.clone());return n}))});
