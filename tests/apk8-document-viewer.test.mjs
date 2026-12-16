import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('../preview-live/index.html',import.meta.url),'utf8');
const viewer=fs.readFileSync(new URL('../preview-live/document-viewer-workflow.js',import.meta.url),'utf8');
const documents=fs.readFileSync(new URL('../preview-live/document-workflow.js',import.meta.url),'utf8');
const receipt=fs.readFileSync(new URL('../preview-live/receipt-workflow.js',import.meta.url),'utf8');

test('document viewer module parses and is loaded after the native save adapter',()=>{
  assert.doesNotThrow(()=>new vm.Script(viewer));
  assert.ok(html.indexOf('document-workflow.js?v=3')<html.indexOf('document-viewer-workflow.js?v=2'));
  assert.ok(html.indexOf('document-viewer-workflow.js?v=2')<html.indexOf('receipt-workflow.js?v=2'));
});

test('generated documents open in an in-app modal with all requested controls',()=>{
  for(const token of ['aibosDocumentViewer','aibosDocumentPreview','data-document-action="print"','data-document-action="save"','data-document-action="cancel"','data-document-action="close"'])assert.ok(viewer.includes(token),'Missing document viewer element: '+token);
  assert.match(viewer,/window\.downloadBlob=wrapped/);
  assert.match(viewer,/openViewer\(blob,filename/);
});

test('PDF, spreadsheet, Word, CSV and text exports have an in-app preview path',()=>{
  assert.match(viewer,/ensurePdfJs/);
  assert.match(viewer,/IntersectionObserver/);
  assert.match(viewer,/XLSX\.read/);
  assert.match(viewer,/type\.includes\('html'\)/);
  assert.match(viewer,/blob\.text\(\)/);
  assert.match(documents,/window\.downloadBlob/);
  assert.match(documents,/C\.prototype\.save=function/);
  assert.match(documents,/x\.writeFile=function/);
});

test('save uses the existing native save adapter and remains explicit when unavailable',()=>{
  assert.match(documents,/AIBOSXNativeFiles/);
  assert.match(documents,/unsupportedInAppSave/);
  assert.match(viewer,/saveDownload\.call\(this,blob,filename\)/);
});

test('printing stays inside the app preview and does not use pop-up windows',()=>{
  assert.match(viewer,/active\.frame\?\.contentWindow/);
  assert.match(viewer,/Full-page document printing is not available in this installed APK yet/);
  assert.doesNotMatch(html,/window\.open\s*\(/);
  assert.doesNotMatch(receipt,/window\.open\s*\(/);
});

test('receipt retains its in-app Print, Save, Cancel and Close workflow',()=>{
  for(const token of ['aibosReceiptModal','aibosReceiptPrint','aibosReceiptSave','aibosReceiptCancel','aibosReceiptClose'])assert.ok(receipt.includes(token),'Missing receipt control: '+token);
});

test('sign-out changes the visible state before waiting for Supabase cleanup',()=>{
  const start=html.indexOf('async function signOut(){');
  const end=html.indexOf('\n}',start);
  assert.ok(start>=0&&end>start);
  const fn=html.slice(start,end);
  assert.ok(fn.indexOf('showSignIn();')<fn.indexOf('await authClient.auth.signOut'));
  assert.match(fn,/session=null/);
});

test('preview remains isolated from production Supabase',()=>{
  assert.match(html,/https:\/\/hicvgrkltwkqhnioakcg\.supabase\.co/);
  assert.doesNotMatch(html,/bhtodxjhgucgwarpaqzy/);
});
