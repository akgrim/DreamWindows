const version='dreamwindows-1'
self.oninstall=e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(['./','index.html','app.js','render.js','app.webmanifest','192.png','512.png','a.png','b.png'])))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(cache=>cache.match(e.request)).then(r=>r||fetch(e.request)))}
