import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../preview-live/shericeri_v14_4_aibos_sync_sw.js',import.meta.url),'utf8');

test('APK8 registers the app-shell service worker on the hosted HTTPS origin',()=>{
  assert.match(html,/navigator\.serviceWorker\.register\(expected/);
  assert.match(sw,/const APP='\.\/index\.html'/);
  assert.match(sw,/const CACHE_NAME=.*v102/);
  assert.match(sw,/const scriptRefs=\[\.\.\.shellHtml\.matchAll/);
  assert.match(sw,/if\(!asset\.ok\)throw new Error/);
  assert.doesNotThrow(()=>new vm.Script(sw));
});

test('navigation returns the cached app shell before waiting for background refresh',()=>{
  assert.match(sw,/const cached=await cache\.match\(APP\);\s*if\(cached\)return cached;/);
  assert.match(sw,/event\.waitUntil\(updatePromise\.then\(\(\)=>\{\}\)\)/);
  assert.match(sw,/return await updatePromise\|\|new Response/);
});

test('same-origin app scripts and styles use cache-first stale-while-revalidate',()=>{
  assert.match(sw,/const cacheable=\/\\\./);
  assert.match(sw,/return cached\|\|await updatePromise\|\|new Response\('',\{status:504\}\)/);
  assert.match(sw,/if\(url\.origin===location\.origin\)/);
});

test('service worker does not cache non-GET writes and preserves the old shell if an update cannot be cached',()=>{
  assert.match(sw,/if\(request\.method!=='GET'\)return/);
  assert.match(sw,/if\(!patched\|\|!patched\.ok\)throw new Error/);
  assert.match(sw,/keys\.filter\(k=>k\.startsWith\('shericeri-preview-'\)&&k!==CACHE_NAME\)/);
});
