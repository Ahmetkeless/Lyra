// Lyra web 11.0.13: dosyalar cihazda durur, yeni sürüm arka planda tek parça iner
const P='lyra-renk-',OLD=P+'aeada5ec4a',V=P+'5587619825',CORE=['./','style.css?v=5587619825','js/lyra.js?v=5587619825','manifest.webmanifest','icon-180.png','icon-192.png','manifest27.webmanifest','icon27-180.png','icon27-192.png','fonts/manrope-latin-ext-wght-normal.woff2','fonts/manrope-latin-wght-normal.woff2','fonts/outfit-latin-ext-wght-normal.woff2','fonts/outfit-latin-wght-normal.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
let old=false;
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.has(OLD).then(o=>{old=o;return caches.keys()}).then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(()=>{if(old)self.clients.matchAll({type:'window'}).then(w=>w.forEach(c=>c.navigate(c.url).catch(()=>{})))})));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
e.respondWith(caches.open(V).then(async c=>{if(r.mode==='navigate'){const k=await c.match('./');if(!k)return fetch(r);const n=fetch(r,{cache:'no-cache'}).then(x=>x.ok?x:k).catch(()=>k);return Promise.race([n,new Promise(z=>setTimeout(()=>z(k),1500))])}const m=await c.match(r);if(m)return m;const n=await fetch(r);if(n.ok&&n.status===200)c.put(r,n.clone());return n}))});
