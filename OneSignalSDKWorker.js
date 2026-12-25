importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
self.addEventListener("install",function(){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil((async function(){
  const keys=await caches.keys();
  await Promise.all(keys.map(function(k){return caches.delete(k)}));
  await self.clients.claim();
})())});
