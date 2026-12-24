import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(path.join(root,'preview-live/index.html'),'utf8');
const documentWorkflow=fs.readFileSync(path.join(root,'preview-live/document-workflow.js'),'utf8');
const documentViewer=fs.readFileSync(path.join(root,'preview-live/document-viewer-workflow.js'),'utf8');
const receiptWorkflow=fs.readFileSync(path.join(root,'preview-live/receipt-workflow.js'),'utf8');
const worker=fs.readFileSync(path.join(root,'preview-live/shericeri_v14_4_aibos_sync_sw.js'),'utf8');

const scriptRefs=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match=>match[1]);
for(const ref of scriptRefs){
  const url=new URL(ref,'https://aibosx-preview.invalid/preview-live/');
  if(url.origin!=='https://aibosx-preview.invalid')continue;
  const file=path.join(root,'preview-live',decodeURIComponent(url.pathname.split('/preview-live/')[1]||''));
  assert.ok(fs.existsSync(file),'Missing hosted app script: '+ref);
  new vm.Script(fs.readFileSync(file,'utf8'),{filename:file});
}
for(const [name,source] of [['document workflow',documentWorkflow],['document viewer',documentViewer],['receipt workflow',receiptWorkflow],['service worker',worker]])new vm.Script(source,{filename:name});

assert.ok(html.includes('document-workflow.js?v=3'));
assert.ok(html.includes('document-viewer-workflow.js?v=2'));
assert.ok(html.includes('receipt-workflow.js?v=2'));
assert.equal((html.match(/window\.open\s*\(/g)||[]).length,0,'No hosted receipt/export flow may open a popup.');
assert.equal((receiptWorkflow.match(/window\.open\s*\(/g)||[]).length,0,'Receipt workflow must remain in-app.');
assert.ok(html.includes('aibosx-immediate-control-feedback'),'All clickable controls need immediate pressed-state feedback.');
assert.ok(html.includes('touch-action:manipulation'));
assert.ok(html.includes('sheriAuthBootstrapPromise'),'Duplicate auth bootstraps must remain serialized.');
assert.ok(html.includes('sheriWorkspaceRendered'),'Navigation must not trigger full workspace rerenders.');
assert.ok(html.includes('sheriAccountingBaseReady'),'Accounting initialization must stay outside generic render.');
const signOutStart=html.indexOf('async function signOut(){');
const signOutEnd=html.indexOf('\n}',signOutStart);
const signOut=html.slice(signOutStart,signOutEnd);
assert.ok(signOutStart>=0&&signOutEnd>signOutStart);
assert.ok(signOut.indexOf('showSignIn();')<signOut.indexOf('await authClient'),'Sign-out must update the UI before auth cleanup.');
assert.ok(html.includes("if(event==='SIGNED_OUT'){session=null;showSignIn()}"));
for(const control of ['data-document-action="print"','data-document-action="save"','data-document-action="cancel"','data-document-action="close"'])assert.ok(documentViewer.includes(control),'Missing document action: '+control);
for(const control of ['aibosReceiptPrint','aibosReceiptSave','aibosReceiptCancel','aibosReceiptClose','aibosReceiptDashboard'])assert.ok(receiptWorkflow.includes(control),'Missing receipt action: '+control);
assert.ok(documentWorkflow.includes('AIBOSXNativeFiles'));
assert.ok(documentWorkflow.includes('unsupportedInAppSave'));
assert.ok(documentViewer.includes('IntersectionObserver'),'PDF pages must render lazily.');
assert.ok(worker.includes('shericeri-preview-v14.4-aibos-sync-v102'));
assert.ok(worker.includes('const scriptRefs='));
assert.ok(worker.includes('event.waitUntil(updatePromise.then(()=>{}))'),'App shell must refresh in the background while cached HTML is served immediately.');
assert.ok(worker.includes('if(request.method!==\'GET\')return'),'Non-GET requests must not be cached.');
assert.ok(html.includes('https://hicvgrkltwkqhnioakcg.supabase.co'),'The hosted APK8 preview must use the isolated preview Supabase project.');
assert.ok(!html.includes('bhtodxjhgucgwarpaqzy'),'Production Supabase must not be referenced.');
console.log('PASS: APK8 hosted update assets, popup-free receipts, in-app document viewer, immediate sign-out and cache-first shell validation.');
