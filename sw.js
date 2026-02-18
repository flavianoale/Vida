const CACHE = "vem-cache-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./sfx/done.wav",
  "./sfx/level.wav",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (e)=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e)=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.map(k=> (k===CACHE)?null:caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e)=>{
  e.respondWith(
    caches.match(e.request).then(resp => resp || fetch(e.request).then(net=>{
      // update cache
      const copy = net.clone();
      caches.open(CACHE).then(c=>c.put(e.request, copy));
      return net;
    }).catch(()=>caches.match("./index.html")))
  );
});