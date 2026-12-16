/* Shericeri V14.4 — inheritance-safe offline application shell + sync wake-up worker */
const CACHE_NAME='shericeri-preview-v14.4-aibos-sync-v102';
const APP='./index.html';
const BRAND_LOGO='./assets/aibosx-logo.webp';
const RELEASE='V14.4.102';

async function patchAppResponse(response){
  if(!response||!response.ok)return response;
  try{
    let html=await response.text();
    html=html.replace(
      "if(/^rw/i.test(queuedLang) && !navigator.onLine && !window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts){setSheriStatus('Kinyarwanda offline voice is not installed on this device.');sheriDiagSet('TTS','Kinyarwanda native bridge NOT INSTALLED');return;}",
      "if(/^rw/i.test(queuedLang) && !navigator.onLine){const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(queuedLang));if(!localTtsReady){setSheriStatus('Kinyarwanda offline voice is not installed on this device.');sheriDiagSet('TTS','Kinyarwanda native bridge NOT INSTALLED');return;}}"
    );
    html=html.replace(
      "const audio=new Audio(`data:${body.mime_type||'audio/wav'};base64,${body.audio_base64}`);audio.preload='auto';await new Promise((resolve,reject)=>{audio.onended=resolve;audio.onerror=()=>reject(new Error('Kinyarwanda TTS audio playback failed'));audio.play().catch(reject)});finish('online-kinya-tts');return true;",
      "const bin=atob(body.audio_base64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);const blob=new Blob([bytes],{type:body.mime_type||'audio/wav'});const objectUrl=URL.createObjectURL(blob);const audio=new Audio();audio.preload='auto';audio.src=objectUrl;try{await new Promise((resolve,reject)=>{audio.onended=resolve;audio.onerror=()=>reject(new Error(`Kinyarwanda TTS audio playback failed (${audio.error?.code||'MEDIA_ERR_UNKNOWN'})`));audio.play().catch(reject)});}finally{audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();URL.revokeObjectURL(objectUrl);}finish('online-kinya-tts');return true;"
    );
    html=html.replace(
      "if(window.SHERICERI_VOICE_BRIDGE?.speak){sheriDiagSet('Kinyarwanda TTS fallback','LOCAL NATIVE BRIDGE');await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-fallback');return;}",
      "const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(lang));if(localTtsReady){sheriDiagSet('Kinyarwanda TTS fallback','LOCAL NATIVE BRIDGE');await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-fallback');return;}"
    );
    html=html.replace(
      "if(window.SHERICERI_VOICE_BRIDGE?.speak){await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-complete');return;}",
      "const localTtsReady=!!(window.SHERICERI_VOICE_BRIDGE?.capabilities?.tts || window.SHERICERI_VOICE_BRIDGE?.isReady&&await window.SHERICERI_VOICE_BRIDGE.isReady(lang));if(localTtsReady){await window.SHERICERI_VOICE_BRIDGE.speak(next,lang);finish('local-bridge-complete');return;}"
    );
    const headers=new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    headers.set('content-type','text/html; charset=utf-8');
    return new Response(html,{status:response.status,statusText:response.statusText,headers});
  }catch(_){return response;}
}

async function fetchAndPatch(request){
  const response=await fetch(request,{cache:'no-store'});
  return patchAppResponse(response);
}

self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache=>{
        // A new worker must not replace the active worker unless it has a
        // valid app shell cached. A failed update leaves the previous cache live.
        const response=await fetch(APP,{cache:'no-store'});
        const patched=await patchAppResponse(response);
        if(!patched||!patched.ok)throw new Error('Could not pre-cache the AIBOSX app shell');
        await cache.put(APP,patched);
        // Pre-cache every same-origin script referenced by the app shell. These
        // are required to show sign-in and the offline workspace on the next launch.
        const shellHtml=await patched.clone().text();
        const scriptRefs=[...shellHtml.matchAll(/<script\\b[^>]*\\bsrc=["']([^"']+\\.js(?:\\?[^"']*)?)["'][^>]*>/gi)].map(match=>match[1]);
        for(const ref of new Set(scriptRefs)){
          const assetUrl=new URL(ref,self.location.href);
          if(assetUrl.origin!==self.location.origin)continue;
          const asset=await fetch(assetUrl.href,{cache:'no-store'});
          if(!asset.ok)throw new Error('Could not pre-cache required app script: '+ref);
          await cache.put(assetUrl.href,asset.clone());
        }
        // Pre-cache the official AIBOSX logo so the app remains branded offline.
        try{const logo=await fetch(BRAND_LOGO,{cache:'reload'});if(logo&&logo.ok)await cache.put(BRAND_LOGO,logo.clone());}catch(_){}
        // The application boot requires supabase-js even when the merchant is
        // working offline. Pre-cache the exact CDN entry points used by index.html.
        // Opaque no-cors script responses are cacheable by the service worker.
        for(const url of [
          'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
          'https://unpkg.com/@supabase/supabase-js@2'
        ]){
          try{
            const request=new Request(url,{mode:'no-cors',cache:'reload'});
            const response=await fetch(request);
            if(response&&(response.ok||response.type==='opaque'))await cache.put(request,response.clone());
          }catch(_){}
        }
      })
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(
        keys.filter(k=>k.startsWith('shericeri-preview-')&&k!==CACHE_NAME).map(k=>caches.delete(k))
      ))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('message',event=>{
  const type=event.data?.type;
  if(type==='SKIP_WAITING')self.skipWaiting();
  if(type==='CLIENT_READY'&&event.source?.postMessage)event.source.postMessage({type:'SHERICERI_SW_READY',version:RELEASE,cache:CACHE_NAME});
});

self.addEventListener('sync',event=>{
  if(event.tag!=='shericeri-outbox-sync')return;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>clients.forEach(client=>client.postMessage({type:'SHERICERI_SYNC_REQUEST'}))));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(request.mode==='navigate'){
    const cachePromise=caches.open(CACHE_NAME);
    const updatePromise=fetchAndPatch(request).then(async response=>{
      if(response&&response.ok)await (await cachePromise).put(APP,response.clone());
      return response;
    }).catch(()=>null);
    // Keep the refresh alive in the background, but return the cached shell
    // immediately so the sign-in screen is not held behind a network round-trip.
    event.waitUntil(updatePromise.then(()=>{}));
    event.respondWith((async()=>{
      const cache=await cachePromise;
      const cached=await cache.match(APP);
      if(cached)return cached;
      return await updatePromise||new Response('AIBOSX is not available offline yet. Connect once to load the app.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});
    })());
    return;
  }
  const isSupabaseRuntime=(url.hostname==='cdn.jsdelivr.net'&&url.pathname.startsWith('/npm/@supabase/supabase-js@2'))||
    (url.hostname==='unpkg.com'&&url.pathname.startsWith('/@supabase/supabase-js@2'));
  if(isSupabaseRuntime){
    event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
      const cached=await cache.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response&&(response.ok||response.type==='opaque'))await cache.put(request,response.clone());
      return response;
    }));
    return;
  }
  if(url.origin===location.origin){
    const cacheable=/\.(?:js|css|webp|png|jpe?g|svg|woff2?)$/i.test(url.pathname);
    if(cacheable){
      const cachePromise=caches.open(CACHE_NAME);
      const updatePromise=fetch(request,{cache:'no-store'}).then(async response=>{
        if(response&&response.ok)await (await cachePromise).put(request,response.clone());
        return response;
      }).catch(()=>null);
      event.waitUntil(updatePromise.then(()=>{}));
      event.respondWith((async()=>{
        const cache=await cachePromise;
        const cached=await cache.match(request);
        return cached||await updatePromise||new Response('',{status:504});
      })());
      return;
    }
    event.respondWith(fetch(request,{cache:'no-store'}).then(response=>{
      if(response&&response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy)).catch(()=>{});}
      return response;
    }).catch(()=>caches.match(request));
  }
});