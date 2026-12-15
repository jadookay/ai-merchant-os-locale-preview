import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
const html=fs.readFileSync(path.join(root,'preview-live/index.html'),'utf8');
const credit=fs.readFileSync(path.join(root,'preview-live/credit-payment-workflow.js'),'utf8');
const staff=fs.readFileSync(path.join(root,'preview-live/staff-responsibility-presets.js'),'utf8');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'locales/manifest.v14.5.0-rc.6.json'),'utf8'));
const inline=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let parsedInline=0;
for(const [,attrs,body] of inline){
  if(/\bsrc\s*=/.test(attrs)||/application\/(ld\+json|json)/i.test(attrs)||/\btype\s*=\s*["']module/i.test(attrs)||!body.trim())continue;
  new Function(body);parsedInline++;
}
const scriptRefs=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js)(?:\?[^"']*)?["'][^>]*>/gi)].map(x=>x[1]);
let parsedExternal=0;
for(const src of new Set(scriptRefs)){
  if(/^https?:\/\//i.test(src))continue;
  const file=path.resolve(root,'preview-live',src.split('?')[0]);
  assert.ok(file.startsWith(path.resolve(root,'preview-live')+path.sep),'External script escapes preview-live: '+src);
  const code=fs.readFileSync(file,'utf8');new Function(code);parsedExternal++;
}
assert.ok(html.includes('https://hicvgrkltwkqhnioakcg.supabase.co'),'Preview must use isolated Supabase.');
assert.ok(!html.includes('bhtodxjhgucgwarpaqzy'),'Production Supabase reference found in preview HTML.');
for(const file of ['credit-payment-workflow.js','staff-responsibility-presets.js','pos-payment-summary.js','performance-fastpath.js','document-workflow.js','business-settings-localization.js']){
  const code=fs.readFileSync(path.join(root,'preview-live',file),'utf8');
  assert.ok(!code.includes('bhtodxjhgucgwarpaqzy'),'Production project reference found in '+file+'.');
}
const receiptStart=html.indexOf('printLastReceipt=function(){');
const receiptEnd=html.indexOf('printSaleTransaction=function(transactionId){',receiptStart);
assert.ok(receiptStart>=0&&receiptEnd>receiptStart,'In-app receipt function not found.');
const receipt=html.slice(receiptStart,receiptEnd);
for(const token of ['aibosReceiptModal','window.__aibosPrintReceipt','window.__aibosCloseReceipt','window.__aibosReceiptDashboard','r.businessAddress','assets/aibosx-logo.webp','@page{size:'])assert.ok(receipt.includes(token),'Receipt feature missing: '+token);
assert.ok(!receipt.includes('window.open'),'Receipt must not open a separate popup.');
assert.ok(html.includes('setBusinessAddress'),'Merchant address setting missing.');
assert.ok(receipt.includes('AIBOSXNativePrint'),'Receipt must disclose the missing native print bridge.');
const documentWorkflow=fs.readFileSync(path.join(root,'preview-live/document-workflow.js'),'utf8');
assert.ok(documentWorkflow.includes('unsupportedInAppSave')&&documentWorkflow.includes('AIBOSXNativeFiles'),'Android WebView export fallback must be explicit when the native file bridge is missing.');
assert.ok(html.includes('credit-payment-workflow.js?v=2'),'Credit workflow cache version not bumped.');
assert.ok(html.includes('staff-responsibility-presets.js?v=2'),'Staff workflow cache version not bumped.');
for(const token of ['paymentVisible','balanceConfirmed','expectedBalance','await loadAll(true)','pending_customer_receipt:'])assert.ok(credit.includes(token),'Credit confirmation guard missing: '+token);
for(const role of ['cashier','inventory','accountant','manager','admin'])assert.ok(staff.includes(role+':{'),'Staff preset missing: '+role);
for(const token of ['manage_payroll','teamPayroll','credit_collection','teamSupplierView','teamCustomerView'])assert.ok(staff.includes(token),'Staff workflow missing: '+token);
assert.equal(manifest.previewReview?.enabled,true,'Isolated locale draft review must remain enabled.');
assert.equal(manifest.previewReview?.productionEnablement,false,'Production locale enablement must remain disabled.');
for(const locale of ['rw','fr','sw']){
  const pack=JSON.parse(fs.readFileSync(path.join(root,'locales',manifest.packFiles[locale]),'utf8'));
  assert.equal(pack.version,manifest.version,locale+' pack version mismatch.');
  for(const key of ['view sales','record sales','view customers','manage customers','view suppliers','manage suppliers and purchases'])assert.ok(pack.translations?.[key],locale+' pack is missing '+key+'.');
}
for(const phrase of ['Gérer la paie et les dossiers du personnel','Genzura imishahara n’amakuru y’abakozi','Simamia mishahara na kumbukumbu za wafanyakazi'])assert.ok(staff.includes(phrase),'Missing payroll translation: '+phrase);
console.log(JSON.stringify({status:'PASS',parsedInline,parsedExternal,receipt:'in-app modal; no popup',credit:'payment row + refreshed balance required',staff:'least-privilege presets',locales:'four-language review packs preserved',backend:'isolated preview only'},null,2));
