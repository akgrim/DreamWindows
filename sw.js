const version='dreamwindows-2'
const files=['./','index.html','style.css','scenes.js','app.js','render.js','app.webmanifest','192.png','512.png']
self.oninstall=e=>{self.skipWaiting();e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'})))))}
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('dreamwindows-')&&n!==version).map(n=>caches.delete(n)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))}
