import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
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
await new Promise(resolveListen=>server.listen(4174,'127.0.0.1',resolveListen));
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({serviceWorkers:'block'});
const page=await context.newPage();

try{
  await page.addInitScript(()=>{
    localStorage.setItem('__aibos_test_online','true');
    window.__AIBOS_TEST_STATE={failNextSale:false,committedTransactions:new Set(),rpcCalls:[]};
    Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>localStorage.getItem('__aibos_test_online')!=='false'});
    const chainFactory=()=>{
      const chain={};
      const methods=['select','eq','neq','in','order','limit','range','insert','update','upsert','delete','match','is','filter','gte','lte'];
      for(const method of methods)chain[method]=()=>chain;
      chain.maybeSingle=async()=>({data:null,error:null});
      chain.single=async()=>({data:null,error:null});
      chain.then=(resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
      return chain;
    };
    const client={
      auth:{
        getSession:async()=>({data:{session:null},error:null}),
        onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
        signOut:async()=>({error:null}),
        refreshSession:async()=>({data:{session:null},error:null})
      },
      from:()=>chainFactory(),
      rpc:async(name,args)=>{
        const state=window.__AIBOS_TEST_STATE;
        state.rpcCalls.push({name,args});
        if(name==='shericeri_register_device_session')return {data:{ok:true},error:null};
        if(name==='shericeri_sync_sale_cart'){
          const tx=args?.p_sales?.[0]?.transaction_id;
          if(state.failNextSale){
            state.failNextSale=false;
            state.committedTransactions.add(tx); // server committed; response was lost
            return {data:null,error:{message:'fetch failed: simulated lost response',status:0}};
          }
          if(state.committedTransactions.has(tx))
            return {data:{ok:true,already_recorded:true,stock_conflict:false},error:null};
          state.committedTransactions.add(tx);
          return {data:{ok:true,already_recorded:false,stock_conflict:false},error:null};
        }
        return {data:{ok:true},error:null};
      }
    };
    window.__AIBOS_TEST_CLIENT=client;
    window.supabase={createClient:()=>client};
  });

  await page.goto('http://127.0.0.1:4174/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.sheriQueue==='function'&&typeof window.sheriGetAll==='function',{timeout:20000});

  // Exercise the real authenticated bootstrap with an isolated in-memory
  // merchant fixture. Two simultaneous SIGNED_IN paths must share one run,
  // and the initial loader must not repeat the device authorization RPC.
  const authBootstrap=await page.evaluate(async()=>{
    const userId='20000000-0000-4000-8000-000000000001';
    const merchantId='10000000-0000-4000-8000-000000000001';
    const merchant={id:merchantId,user_id:userId,name:'SautiX browser fixture',category:'Retail',country:'RW',currency:'RWF'};
    await sheriPut('merchants',merchantId,{user_id:userId,record:merchant});
    const originals={render:window.render,loadAll:window.loadAll,subscribe:window.sheriSubscribeMerchantRealtime,
      heartbeat:window.sheriServerHeartbeat,sync:window.sheriSyncOutbox,advisor:window.checkAdvisor};
    let renders=0;const loads=[];
    window.render=()=>{renders++};
    window.loadAll=async(...args)=>{loads.push(args);return true};
    window.sheriSubscribeMerchantRealtime=()=>{};
    window.sheriServerHeartbeat=()=>{};
    window.sheriSyncOutbox=()=>{};
    window.checkAdvisor=()=>{};
    const sessionFixture={access_token:'isolated-auth-simulation',user:{id:userId}};
    await Promise.all([onAuthed(sessionFixture),onAuthed(sessionFixture)]);
    sheriWorkspaceRendered=true;
    const beforeNavigation=renders;
    show('inventory');show('sales');show('dashboard');
    const navigationRenders=renders-beforeNavigation;
    const result={renders,loads,navigationRenders,deviceRegistrations:window.__AIBOS_TEST_STATE.rpcCalls.filter(x=>x.name==='shericeri_register_device_session').length,
      merchantName:state.merchant?.name||null,doneUser:sheriAuthBootstrapDoneUserId||null};
    window.render=originals.render;window.loadAll=originals.loadAll;
    window.sheriSubscribeMerchantRealtime=originals.subscribe;window.sheriServerHeartbeat=originals.heartbeat;
    window.sheriSyncOutbox=originals.sync;window.checkAdvisor=originals.advisor;
    session=null;state.merchant=null;sheriAuthBootstrapDoneUserId=null;
    return result;
  });
  assert.equal(authBootstrap.merchantName,'SautiX browser fixture');
  assert.equal(authBootstrap.renders,2,'one bootstrap may render once at sign-in and once after the data-load promise resolves');
  assert.deepEqual(authBootstrap.loads,[[true,true]],'initial data load must reuse the completed device authorization check');
  assert.equal(authBootstrap.deviceRegistrations,1,'one device authorization registration is expected during initial sign-in');
  assert.equal(authBootstrap.navigationRenders,0,'navigation taps after workspace render must not trigger a full workspace rebuild');
  console.log('PASS: concurrent authentication shares one bootstrap, one device check, and navigation does not rebuild the workspace');

  // Exercise the real authenticated SautiX hydration path and real loadAll()
  // against deterministic Supabase-shaped fixtures (never production).
  const hydration=await page.evaluate(async()=>{
    const userId='20000000-0000-4000-8000-000000000002';
    const merchantId='10000000-0000-4000-8000-000000000002';
    const merchant={id:merchantId,user_id:userId,name:'SautiX hydration fixture',category:'Retail',country:'RW',currency:'RWF'};
    const rows=(prefix,count,make)=>Array.from({length:count},(_,i)=>({id:prefix+'-'+String(i+1).padStart(3,'0'),merchant_id:merchantId,...make(i)}));
    const fixtures={
      merchants:[merchant],
      products:rows('product',3,i=>({name:['Rice','Cooking oil','Soap'][i],stock:20-i,reorder:5,cost:500,sell:700,created_at:'2026-12-01T00:00:00Z'})),
      sales:rows('sale',21,i=>({product_id:'product-'+String((i%3)+1).padStart(3,'0'),product_name_snapshot:'SautiX item',qty:1,price:700,cost:500,payment_method:'cash',created_at:new Date(Date.UTC(2026,11,1+i)).toISOString()})),
      expenses:rows('expense',2,i=>({description:'Operating expense '+(i+1),amount:1000+i*500,created_at:'2026-12-05T00:00:00Z'})),
      suppliers:rows('supplier',2,i=>({name:'Supplier '+(i+1),created_at:'2026-12-01T00:00:00Z'})),
      journal_entries:rows('journal-entry',71,i=>({entry_number:'JE-'+(i+1),description:'Fixture journal '+(i+1),status:'posted',created_at:'2026-12-01T00:00:00Z'})),
      journal_lines:rows('journal-line',148,i=>({journal_entry_id:'journal-entry-'+String((i%71)+1).padStart(3,'0'),account_id:'account-'+(i%8),debit:i%2?0:100,credit:i%2?100:0,created_at:'2026-12-01T00:00:00Z'})),
      chart_of_accounts:ACC_DEFAULT_ACCOUNTS.map(([code,name,type],i)=>({id:'account-'+i,merchant_id:merchantId,code,name,type,active:true})),
      accounting_settings:[{id:'settings-1',merchant_id:merchantId,locked_through:null}],
      shericeri_memory:[],customers:[],purchases:[],cash_entries:[],budgets:[],invoices:[],bills:[],payments:[],bank_accounts:[],tax_rates:[],recurring_transactions:[],audit_log:[]
    };
    const originalFrom=sb.from.bind(sb),originalRpc=sb.rpc.bind(sb);
    const originalRender=window.render,originalLoadAll=window.loadAll;
    const originalSubs=window.sheriSubscribeMerchantRealtime,originalKick=window.sherriSyncKick;
    const originalHeartbeat=window.sheriServerHeartbeat,originalSync=window.sheriSyncOutbox,originalAdvisor=window.checkAdvisor;
    let renderCount=0,loadArgs=null,deviceChecks=0;const syncArgs=[];
    sb.from=(table)=>{
      const chain={};
      for(const method of ['select','eq','neq','in','order','limit','range','insert','update','upsert','delete','match','is','filter','gte','lte'])chain[method]=()=>chain;
      chain.maybeSingle=async()=>({data:table==='merchants'?merchant:table==='accounting_settings'?fixtures.accounting_settings[0]:null,error:null});
      chain.single=chain.maybeSingle;
      chain.then=(resolve,reject)=>Promise.resolve({data:fixtures[table]||[],error:null}).then(resolve,reject);
      return chain;
    };
    sb.rpc=async(name,args)=>{
      window.__AIBOS_TEST_STATE.rpcCalls.push({name,args});
      if(name==='shericeri_register_device_session'){deviceChecks++;return {data:{ok:true},error:null};}
      if(name==='shericeri_ensure_operational_accounts')return {data:{accounts:fixtures.chart_of_accounts},error:null};
      if(name==='shericeri_list_merchant_product_batches')return {data:[],error:null};
      return {data:{ok:true},error:null};
    };
    window.render=()=>{renderCount++;return originalRender()};
    window.loadAll=async(...args)=>{loadArgs=args;const p=originalLoadAll(...args);window.__SAUTIX_HYDRATION_PROMISE=p;return p};
    window.sheriSubscribeMerchantRealtime=()=>{};
    window.sherriSyncKick=()=>{};
    window.sheriServerHeartbeat=()=>{};
    window.sheriSyncOutbox=(...args)=>{syncArgs.push(args)};
    window.checkAdvisor=()=>{};
    await sheriPut('merchants',merchantId,{user_id:userId,record:merchant});
    sheriWorkspaceRendered=false;sheriAuthBootstrapDoneUserId=null;
    await onAuthed({access_token:'isolated-hydration-fixture',user:{id:userId}});
    await window.__SAUTIX_HYDRATION_PROMISE;
    const result={
      merchant:state.merchant?.name||null,
      products:state.products.length,sales:state.sales.length,expenses:state.expenses.length,suppliers:state.suppliers.length,
      journalEntries:state.journalEntries.length,journalLines:state.journalLines.length,
      renderCount,loadArgs,deviceChecks,syncArgs,
      dashboardText:document.getElementById('metrics')?.textContent||'',
      connectivity:document.getElementById('sheriConnectivityLabel')?.textContent||''
    };
    sb.from=originalFrom;sb.rpc=originalRpc;window.render=originalRender;window.loadAll=originalLoadAll;
    window.sheriSubscribeMerchantRealtime=originalSubs;window.sherriSyncKick=originalKick;
    window.sheriServerHeartbeat=originalHeartbeat;window.sheriSyncOutbox=originalSync;window.checkAdvisor=originalAdvisor;
    session=null;state.merchant=null;sheriWorkspaceRendered=false;sheriAuthBootstrapDoneUserId=null;
    return result;
  });
  assert.equal(hydration.merchant,'SautiX hydration fixture');
  assert.deepEqual([hydration.products,hydration.sales,hydration.expenses,hydration.suppliers],[3,21,2,2]);
  assert.deepEqual([hydration.journalEntries,hydration.journalLines],[71,148]);
  assert.deepEqual(hydration.loadArgs,[true,true]);
  assert.equal(hydration.deviceChecks,1);
  assert.deepEqual(hydration.syncArgs,[[true]],'immediate post-login sync must reuse the verified device authorization');
  assert.ok(hydration.dashboardText.includes('Total revenue'),'dashboard metrics must render after server hydration');
  assert.ok(hydration.connectivity.includes('Online'),'hydrated workspace should report online after successful fixture refresh');
  console.log('PASS: real authenticated SautiX bootstrap and loadAll hydrate business and accounting records before dashboard render');

  // The dedicated receipt module must keep the user in-app and wait for a print/PDF choice.
  await page.setViewportSize({width:360,height:800});
  const receiptFlow=await page.evaluate(()=>{
    window.__lastReceipt={business:'SautiX receipt fixture',businessAddress:'Kigali, Rwanda',invoice:'INV-SAUTIX-TEST',
      createdAt:'2026-12-16T05:00:00Z',total:700,method:'Cash',paperWidth:'58mm',cashier:'Test cashier',
      items:[{name:'Rice',qty:1,price:700}]};
    const originalOpen=window.open,originalPrint=window.print;
    let popupCalls=0,printCalls=0;
    window.open=()=>{popupCalls++;return null};
    window.print=()=>{printCalls++};
    printLastReceipt();
    const modal=document.getElementById('aibosReceiptModal');
    const paper=document.getElementById('aibosReceiptPaper');
    const initial={visible:!!modal?.classList.contains('open'),preview:paper?.textContent?.includes('SautiX receipt fixture')||false,
      print:!!document.getElementById('aibosReceiptPrint'),pdf:!!document.getElementById('aibosReceiptSave'),
      cancel:!!document.getElementById('aibosReceiptCancel'),dashboard:!!document.getElementById('aibosReceiptDashboard'),modalWidth:modal?.getBoundingClientRect().width||0,viewportWidth:innerWidth};
    document.getElementById('aibosReceiptPrint')?.click();
    document.getElementById('aibosReceiptSave')?.click();
    const callsAfterChoices=printCalls;
    document.getElementById('aibosReceiptCancel')?.click();
    const cancelled=!modal?.classList.contains('open')&&document.body.style.overflow!=='hidden';
    printLastReceipt();
    document.getElementById('aibosReceiptDashboard')?.click();
    const returned=!document.getElementById('aibosReceiptModal')?.classList.contains('open')&&document.getElementById('dashboard')?.classList.contains('active');
    window.open=originalOpen;window.print=originalPrint;
    return {...initial,popupCalls,printCalls:callsAfterChoices,cancelled,returned,
      hint:document.getElementById('aibosReceiptHint')?.textContent||''};
  });
  console.log('Receipt flow diagnostics:',JSON.stringify(receiptFlow));
  assert.equal(receiptFlow.visible,true);
  assert.equal(receiptFlow.preview,true);
  assert.equal(receiptFlow.viewportWidth,360);
  assert.ok(receiptFlow.modalWidth<=360,'receipt modal must fit a narrow Android-sized viewport');
  assert.equal(receiptFlow.popupCalls,0,'receipt must not open a separate popup');
  assert.equal(receiptFlow.printCalls,2,'print and save-as-PDF must each require a deliberate print-dialog action');
  assert.ok(receiptFlow.print&&receiptFlow.pdf&&receiptFlow.cancel&&receiptFlow.dashboard);
  assert.equal(receiptFlow.cancelled,true,'cancel must close the receipt and restore app scrolling');
  assert.equal(receiptFlow.returned,true,'dashboard action must return to the dashboard');
  console.log('PASS: in-app receipt preview, explicit print/PDF, cancel and dashboard return work without a popup');

  const nativeBridgeFlow=await page.evaluate(()=>{
    const descriptor=Object.getOwnPropertyDescriptor(Navigator.prototype,'userAgent');
    Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14; Pixel Build/UP1A) AppleWebKit/537.36 Version/4.0 Chrome/120.0 Mobile Safari/537.36 wv'});
    const originalBridge=window.AIBOSXNativePrint,originalPrint=window.print,calls=[];
    window.AIBOSXNativePrint={printReceipt:(mode,width)=>calls.push([mode,width])};
    window.print=()=>{throw new Error('Android WebView should use the native print bridge')};
    printLastReceipt();
    document.getElementById('aibosReceiptPrint')?.click();
    document.getElementById('aibosReceiptSave')?.click();
    document.getElementById('aibosReceiptCancel')?.click();
    window.AIBOSXNativePrint=originalBridge;window.print=originalPrint;
    if(descriptor)Object.defineProperty(navigator,'userAgent',descriptor);
    else delete navigator.userAgent;
    return calls;
  });
  assert.deepEqual(nativeBridgeFlow,[['print','58mm'],['pdf','58mm']],'Android WebView receipt actions must call the native PrintManager bridge');
  console.log('PASS: Android WebView print and Save-as-PDF actions call the native bridge');

  // Low-end Android-style viewport and CPU-throttled navigation regression.
  await page.setViewportSize({width:360,height:800});
  const mobileSession=await context.newCDPSession(page);
  await mobileSession.send('Emulation.setCPUThrottlingRate',{rate:4});
  const mobileNavigation=await page.evaluate(()=>{
    const original=window.render;let fullRenders=0;
    window.render=()=>{fullRenders++;return original()};
    sheriWorkspaceRendered=true;
    const views=['inventory','sales','expenses','dashboard','inventory','dashboard'];
    for(const view of views)show(view);
    const active=views.filter(v=>document.getElementById(v)?.classList.contains('active')).at(-1)||null;
    window.render=original;
    return {fullRenders,active,width:innerWidth,height:innerHeight};
  });
  await mobileSession.detach();
  assert.equal(mobileNavigation.width,360);
  assert.equal(mobileNavigation.fullRenders,0,'mobile navigation under CPU throttling must not rebuild the workspace');
  assert.equal(mobileNavigation.active,'dashboard');
  console.log('PASS: mobile-size, 4x CPU-throttled navigation remains responsive without full workspace rerenders');

  // Queue a sale while offline. The app's actual IndexedDB/outbox functions are used.
  const key=await page.evaluate(async()=>{
    localStorage.setItem('__aibos_test_online','false');
    window.dispatchEvent(new Event('offline'));
    const merchantId='10000000-0000-4000-8000-000000000001';
    const productId='40000000-0000-4000-8000-000000000001';
    state.merchant={id:merchantId,user_id:'20000000-0000-4000-8000-000000000001',name:'Offline batch simulation'};
    state.products=[{id:productId,merchant_id:merchantId,name:'Offline restart test item',stock:3,cost:25,sell:50,expiry_date:'2026-12-31'}];
    state.productBatches=[
      {id:'a0000000-0000-4000-8000-000000000011',merchant_id:merchantId,product_id:productId,batch_number:'LOT-EARLY',expiry_date:'2026-12-31',quantity_received:1,quantity_remaining:1,unit_cost:20,source_type:'purchase_receipt',received_at:'2026-01-01T00:00:00Z'},
      {id:'a0000000-0000-4000-8000-000000000012',merchant_id:merchantId,product_id:productId,batch_number:'LOT-LATE',expiry_date:'2027-01-31',quantity_received:2,quantity_remaining:2,unit_cost:25,source_type:'purchase_receipt',received_at:'2026-01-02T00:00:00Z'}
    ];
    await sheriPut('merchants',merchantId,{user_id:state.merchant.user_id,record:{...state.merchant}});
    await sheriBulkPut('products',state.products.map(x=>({key:x.id,merchant_id:merchantId,record:{...x}})));
    await sheriBulkPut('batches',state.productBatches.map(x=>({key:x.id,merchant_id:merchantId,record:{...x}})));
    const record={
      id:'70000000-0000-4000-8000-000000000001',
      merchant_id:merchantId,
      product_id:productId,
      transaction_id:'60000000-0000-4000-8000-000000000099',
      invoice_number:'OFFLINE-RESTART-001',
      product_name_snapshot:'Offline restart test item',
      qty:1,price:50,cost:25,payment_method:'cash',
      created_at:'2026-12-13T00:00:00.000Z'
    };
    const outboxKey=await sheriQueue({type:'sale_cart_upsert',records:[record],stockChecks:[{
      product_id:record.product_id,expected_server_stock:3,local_stock:2,qty:1
    }]});
    state.products[0].stock=2;
    await sheriPut('products',productId,{merchant_id:merchantId,record:{...state.products[0]}});
    return outboxKey;
  });
  assert.ok(key,'the app should return a durable outbox key');
  let queued=await page.evaluate(()=>sheriGetAll('outbox'));
  assert.equal(queued.length,1);
  assert.equal(queued[0].key,key);
  assert.equal(queued[0].op.type,'sale_cart_upsert');
  const batchDiagnostics=await page.evaluate(()=>({
    merchantId:state.merchant?.id||null,
    cachedBatches:(state.productBatches||[]).map(b=>({id:b.id,product_id:b.product_id,batch_number:b.batch_number,expiry_date:b.expiry_date,remaining:b.quantity_remaining})),
    allocations:queued=>queued.local_batch_allocations||null
  }));
  console.log('Offline FEFO batch diagnostics:',JSON.stringify({batchDiagnostics,operation:queued[0].op.local_batch_allocations||null}));
  assert.equal(queued[0].op.local_batch_allocations?.[0]?.batches?.[0]?.batch_number,'LOT-EARLY','offline sale must consume the earliest-expiring batch first');
  const batchAfterQueue=await page.evaluate(async()=>sheriGetAll('batches'));
  assert.equal(batchAfterQueue.find(x=>x.record?.batch_number==='LOT-EARLY')?.record?.quantity_remaining,0);
  assert.equal(batchAfterQueue.find(x=>x.record?.batch_number==='LOT-LATE')?.record?.quantity_remaining,2);

  // Reload while offline: both the outbox item and batch cache must survive.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.sheriGetAll==='function',{timeout:20000});
  const afterRestart=await page.evaluate(async key=>{
    await sheriLoadLocalSnapshot('10000000-0000-4000-8000-000000000001');
    const rows=await sheriGetAll('outbox');
    return {item:rows.find(x=>x.key===key)||null,batches:state.productBatches};
  },key);
  assert.ok(afterRestart.item,'queued sale must survive an app restart');
  assert.equal(afterRestart.item.op.records[0].transaction_id,'60000000-0000-4000-8000-000000000099');
  assert.equal(afterRestart.batches.find(x=>x.batch_number==='LOT-EARLY')?.quantity_remaining,0,'offline batch depletion must survive restart');
  assert.equal(afterRestart.batches.find(x=>x.batch_number==='LOT-LATE')?.quantity_remaining,2);

  // A purchase received while offline must add its batch to the same durable cache.
  const offlinePurchaseBatch=await page.evaluate(async()=>{
    const p=state.products.find(x=>x.id==='40000000-0000-4000-8000-000000000001');
    p.stock+=2;
    await sheriPut('products',p.id,{merchant_id:state.merchant.id,record:{...p}});
    await sheriApplyLocalBatchOperation({type:'purchase_upsert',record:{
      id:'90000000-0000-4000-8000-000000000011',batch_id:'a0000000-0000-4000-8000-000000000013',
      product_id:p.id,status:'received',qty:2,unit_cost:15,batch_number:'LOT-OFFLINE',
      expiry_date:'2027-02-15',purchased_at:'2026-12-13T00:00:00Z'
    }});
    return {stock:p.stock,batch:state.productBatches.find(x=>x.batch_number==='LOT-OFFLINE')||null};
  });
  assert.equal(offlinePurchaseBatch.stock,4);
  assert.equal(offlinePurchaseBatch.batch?.quantity_remaining,2,'offline purchase receipt must cache its new batch');

  // Reconnect. First server call commits but its response is lost; the retry
  // must reuse the exact transaction IDs and clear the durable queue only
  // after the server confirms the already-committed invoice.
  await page.evaluate(()=>{
    localStorage.setItem('__aibos_test_online','true');
    session={access_token:'simulation-token',user:{id:'20000000-0000-4000-8000-000000000001'}};
    state.merchant={id:'10000000-0000-4000-8000-000000000001',user_id:'20000000-0000-4000-8000-000000000001',_localOnly:false};
    sb=window.__AIBOS_TEST_CLIENT;
    loadAll=async()=>true;
    sheriScheduleSyncRetry=async()=>{};
    sherriSyncKick=()=>{};
    window.__AIBOS_TEST_STATE.failNextSale=true;
  });
  const readiness=await page.evaluate(()=>({
    online:navigator.onLine,
    hasLock:!!navigator.locks?.request,
    hasSession:!!session?.access_token,
    merchantId:state?.merchant?.id||null,
    busy:!!sheriSyncBusy,
    batchDepth:sheriSyncBatchDepth,
    localDbReady:!!sheriOfflineDb
  }));
  assert.equal(readiness.online,true);
  assert.equal(readiness.hasLock,true,'Chromium must expose the Web Locks API on localhost');
  assert.equal(readiness.hasSession,true);
  assert.ok(readiness.merchantId);
  await page.evaluate(()=>{sheriSyncBusy=false;sheriSyncBatchDepth=0;return sheriSyncOutbox()});
  const firstAttempt=await page.evaluate(async key=>{
    const rows=await sheriGetAll('outbox');
    return {item:rows.find(x=>x.key===key)||null,rpcCalls:window.__AIBOS_TEST_STATE.rpcCalls.map(x=>x.name),busy:sheriSyncBusy};
  },key);
  if(!firstAttempt.item||firstAttempt.item.attempts!==1)console.log('Outbox first-attempt diagnostics:',JSON.stringify({readiness,after:firstAttempt}));
  assert.ok(firstAttempt.item,'a lost response must not discard the outbox record');
  assert.equal(firstAttempt.item.attempts,1);
  const retryItem=firstAttempt.item;
  assert.equal(retryItem.blocked,false);
  assert.ok(retryItem.next_retry_at,'a retry time should be scheduled');

  await page.evaluate(async key=>{
    const item=(await sheriGetAll('outbox')).find(x=>x.key===key);
    await sheriPut('outbox',key,{...item,next_retry_at:null});
  },key);
  await page.evaluate(()=>sheriSyncOutbox());

  const finalState=await page.evaluate(async key=>{
    const rows=await sheriGetAll('outbox');
    const saleCalls=window.__AIBOS_TEST_STATE.rpcCalls.filter(x=>x.name==='shericeri_sync_sale_cart');
    return {
      remaining:rows.some(x=>x.key===key),
      saleCallCount:saleCalls.length,
      transactionIds:saleCalls.map(x=>x.args.p_sales[0].transaction_id),
      serverCommitCount:window.__AIBOS_TEST_STATE.committedTransactions.size
    };
  },key);
  assert.equal(finalState.remaining,false,'successful exact retry should remove the outbox item');
  assert.equal(finalState.saleCallCount,2,'one lost response and one idempotent retry are expected');
  assert.deepEqual(finalState.transactionIds,[
    '60000000-0000-4000-8000-000000000099',
    '60000000-0000-4000-8000-000000000099'
  ]);
  assert.equal(finalState.serverCommitCount,1,'the server-side transaction must be committed once');

  console.log('PASS: real app IndexedDB outbox survives offline reload.');
  console.log('PASS: lost sale-sync response leaves a retryable durable queue item.');
  console.log('PASS: reconnect retries the same transaction ID and clears the queue after idempotent confirmation.');
  console.log('PASS: simulated server commit occurs exactly once.');
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
