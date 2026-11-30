/* offline: rede primeiro, cópia guardada se não houver internet (só os arquivos do próprio site) */
var CACHE = "financeiro-v1";
self.addEventListener("install", function(){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function(e){
  if(e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function(r){
    var c = r.clone(); caches.open(CACHE).then(function(k){ k.put(e.request, c); });
    return r;
  }).catch(function(){ return caches.match(e.request, {ignoreSearch:true}); }));
});
