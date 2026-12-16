import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file=resolve(ROOT,'.'+pathname);
    if(file!==ROOT&&!file.startsWith(ROOT+sep)){res.writeHead(403);res.end('Forbidden');return;}
    const body=await readFile(file);
    res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});
    res.end(body);
  }catch(_){res.writeHead(404);res.end('Not found');}
});
await new Promise(done=>server.listen(4172,'127.0.0.1',done));
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true});
const page=await context.newPage();

await page.addInitScript(()=>{
  const chain=()=>{
    const q={};
    for(const name of ['select','eq','neq','in','order','limit','range','insert','update','upsert','delete','match','is','filter','gte','lte'])q[name]=()=>q;
    q.maybeSingle=async()=>({data:null,error:null});
    q.single=async()=>({data:null,error:null});
    q.then=(resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
    return q;
  };
  const client={
    auth:{getSession:async()=>({data:{session:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({error:null}),refreshSession:async()=>({data:{session:null},error:null})},
    from:()=>chain(),rpc:async()=>({data:{ok:true},error:null})
  };
  window.supabase={createClient:()=>client};
});

try{
  await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
  await page.route('https://unpkg.com/**',route=>route.abort());
  await page.goto('http://localhost:4172/preview-live/index.html?aibos_locale_review=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,{timeout:30000});
  const cacheState=await page.evaluate(async()=>{
    const keys=await caches.keys(),name=keys.find(x=>x.includes('v102'));
    if(!name)return {keys,app:false,viewer:false};
    const cache=await caches.open(name);
    const app=await cache.match('./index.html');
    const viewer=await cache.match(new URL('./document-viewer-workflow.js?v=2',location.href).href);
    return {keys,app:!!app,viewer:!!viewer};
  });
  assert.ok(cacheState.app,'the installed worker must have the app shell cached');
  assert.ok(cacheState.viewer,'the hosted document viewer script must be cached');
  console.log('PASS: service worker installed and cached the APK8 app shell and document viewer');

  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('#authScreen',{state:'visible',timeout:20000});
  const offlineAuth=await page.locator('#authScreen').evaluate(el=>getComputedStyle(el).display!=='none');
  assert.equal(offlineAuth,true,'cached sign-in screen must render without a network round-trip');
  console.log('PASS: cached APK8 sign-in screen opens while the device is offline');

  await page.evaluate(()=>{
    window.downloadBlob(new Blob(['Product,Quantity\nRice,2'],{type:'text/csv'}),'offline-inventory.csv');
  });
  await page.waitForSelector('#aibosDocumentViewer.open',{timeout:10000});
  const preview=await page.frameLocator('#aibosDocumentFrame').locator('body').innerText();
  assert.ok(preview.includes('offline-inventory.csv')||preview.includes('Rice,2'));
  await page.frameLocator('#aibosDocumentFrame').evaluate(()=>{window.__printCalled=false;window.print=()=>{window.__printCalled=true};});
  await page.locator('#aibosDocumentPrint').click();
  const printCalled=await page.frameLocator('#aibosDocumentFrame').evaluate(()=>window.__printCalled);
  assert.equal(printCalled,true,'Print should use the in-app preview frame');
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#aibosDocumentSave').click();
  const download=await downloadPromise;
  assert.equal(download.suggestedFilename(),'offline-inventory.csv');
  await page.locator('#aibosDocumentCancel').click();
  await page.waitForSelector('#aibosDocumentViewer.open',{state:'detached',timeout:5000}).catch(async()=>{
    const visible=await page.locator('#aibosDocumentViewer').evaluate(el=>el.classList.contains('open'));
    assert.equal(visible,false);
  });
  console.log('PASS: offline CSV preview supports in-app Print, Save and Cancel');

  const pdfPreview=await page.evaluate(async()=>{
    window.ensurePdfJs=async()=>({getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({
      getViewport:({scale})=>({width:100*scale,height:140*scale}),
      render:()=>({promise:Promise.resolve()})
    })})})});
    window.downloadBlob(new Blob([new Uint8Array([1,2,3])],{type:'application/pdf'}),'sample-report.pdf');
    return true;
  });
  assert.equal(pdfPreview,true);
  await page.waitForSelector('#aibosDocumentPages canvas',{timeout:10000});
  const pdfPages=await page.locator('#aibosDocumentPages canvas').count();
  assert.equal(pdfPages,1);
  await page.evaluate(()=>{window.__pdfPrintCalled=false;window.print=()=>{window.__pdfPrintCalled=true};});
  await page.locator('#aibosDocumentPrint').click();
  assert.equal(await page.evaluate(()=>window.__pdfPrintCalled),true);
  await page.locator('#aibosDocumentClose').click();
  assert.equal(await page.locator('#aibosDocumentViewer').evaluate(el=>el.classList.contains('open')),false);
  console.log('PASS: PDF pages render progressively and Close returns to the app');

  await page.evaluate(()=>{
    Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 wv'});
    window.downloadBlob(new Blob(['Invoice,Amount\\nINV-1,100'],{type:'text/csv'}),'android-invoice.csv');
  });
  await page.waitForSelector('#aibosDocumentViewer.open',{timeout:10000});
  await page.locator('#aibosDocumentSave').click();
  await page.locator('#aibosDocumentPrint').click();
  const androidHint=await page.locator('#aibosDocumentHint').innerText();
  assert.ok(androidHint.includes('This APK supports its receipt printer only'),'APK8 must clearly disclose unsupported full-page native print.');
  assert.equal(await page.locator('#aibosDocumentViewer').evaluate(el=>el.classList.contains('open')),true,'unsupported native actions must not dismiss the preview');
  await page.locator('#aibosDocumentClose').click();
  console.log('PASS: APK8 preview keeps unsupported native save/A4 print actions visible and honest');

  const signOutState=await page.evaluate(()=>{
    window.sheriStopMerchantRealtime=()=>{};
    sb.auth.signOut=()=>new Promise(()=>{});
    session={access_token:'fixture',user:{id:'offline-fixture'}};
    document.getElementById('appRoot').style.display='block';
    document.getElementById('authScreen').style.display='none';
    signOut();
    return {auth:getComputedStyle(document.getElementById('authScreen')).display,app:getComputedStyle(document.getElementById('appRoot')).display};
  });
  assert.equal(signOutState.auth,'flex');
  assert.equal(signOutState.app,'none');
  console.log('PASS: sign-out returns to sign-in before a deliberately stalled auth cleanup promise resolves');
}finally{
  await context.close();
  await browser.close();
  await new Promise(done=>server.close(done));
}
