/* In-app preview layer for every generated export.
 * The existing document-workflow.js remains responsible for the actual save
 * operation; this layer keeps the document inside AIBOSX until the user acts.
 */
(function(){
  'use strict';
  const androidWebView=()=>/Android/i.test(navigator.userAgent||'')&&/\bwv\b/i.test(navigator.userAgent||'');
  const esc=value=>String(value==null?'':value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  const t=(en,fr,rw,sw)=>{try{return typeof window.sheriDocumentText==='function'?window.sheriDocumentText(en,fr,rw,sw):en}catch(_){return en}};
  let active=null;

  function ensureViewer(){
    if(document.getElementById('aibosDocumentViewer'))return;
    const style=document.createElement('style');
    style.id='aibosDocumentViewerStyles';
    style.textContent=`
#aibosDocumentViewer{position:fixed;inset:0;z-index:25000;background:rgba(2,6,23,.78);display:none;align-items:center;justify-content:center;padding:10px;box-sizing:border-box}
#aibosDocumentViewer.open{display:flex}
#aibosDocumentDialog{display:flex;flex-direction:column;width:min(980px,100%);height:min(94dvh,920px);background:#fff;color:#172033;border:1px solid #d4af37;border-radius:15px;box-shadow:0 24px 70px #0006;overflow:hidden}
#aibosDocumentHeader{display:flex;align-items:center;gap:9px;padding:11px 13px;background:#010080;color:#f7eb5b}
#aibosDocumentTitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800;font-size:14px}
#aibosDocumentHeader button,#aibosDocumentActions button{min-height:40px;border:0;border-radius:8px;padding:8px 12px;font-weight:700;cursor:pointer}
#aibosDocumentHeader button{background:transparent;border:1px solid #f7eb5b;color:#f7eb5b}
#aibosDocumentPreview{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:#eef1f6;padding:12px}
#aibosDocumentFrame{display:block;width:100%;height:100%;min-height:500px;border:0;background:#fff}
#aibosDocumentPages{display:flex;flex-direction:column;align-items:center;gap:12px}
#aibosDocumentPages canvas{display:block;max-width:100%;height:auto;background:#fff;box-shadow:0 1px 5px #0002}
#aibosDocumentPages .page-label{font:11px system-ui;color:#6b7280;text-align:center;padding:3px}
#aibosDocumentActions{display:flex;flex-wrap:wrap;gap:8px;padding:10px 13px;border-top:1px solid #e5e7eb;background:#fff}
#aibosDocumentActions button{flex:1 1 18%;font-size:13px}
#aibosDocumentPrint{background:#010080;color:#f7eb5b}
#aibosDocumentSave{background:#f7eb5b;color:#010080;border:1px solid #010080!important}
#aibosDocumentCancel,#aibosDocumentClose{background:#e5e7eb;color:#172033}
#aibosDocumentHint{flex:1 1 100%;font-size:11px;color:#6b7280;text-align:center}
@media(max-width:520px){#aibosDocumentViewer{padding:4px}#aibosDocumentDialog{height:96dvh;border-radius:10px}#aibosDocumentPreview{padding:6px}#aibosDocumentActions button{flex:1 1 40%}}
@media print{
  @page{size:auto;margin:12mm}
  body>*:not(#aibosDocumentViewer){display:none!important}
  #aibosDocumentViewer{display:block!important;position:static!important;inset:auto!important;padding:0!important;background:#fff!important}
  #aibosDocumentDialog{display:block!important;width:auto!important;height:auto!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:visible!important}
  #aibosDocumentHeader,#aibosDocumentActions{display:none!important}
  #aibosDocumentPreview{display:block!important;overflow:visible!important;padding:0!important;background:#fff!important}
  #aibosDocumentFrame{height:auto!important;min-height:0!important}
  #aibosDocumentPages canvas{max-width:100%!important;box-shadow:none!important;break-after:page;page-break-after:always}
}
`;
    document.head.appendChild(style);
    const modal=document.createElement('div');
    modal.id='aibosDocumentViewer';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','aibosDocumentTitle');
    modal.innerHTML=`
      <section id="aibosDocumentDialog">
        <header id="aibosDocumentHeader">
          <strong id="aibosDocumentTitle">Document preview</strong>
          <button type="button" data-document-action="close" aria-label="Close document">Close ✕</button>
        </header>
        <div id="aibosDocumentPreview"></div>
        <footer id="aibosDocumentActions">
          <button type="button" id="aibosDocumentPrint" data-document-action="print">Print</button>
          <button type="button" id="aibosDocumentSave" data-document-action="save">Save</button>
          <button type="button" id="aibosDocumentCancel" data-document-action="cancel">Cancel</button>
          <button type="button" id="aibosDocumentClose" data-document-action="close">Close</button>
          <div id="aibosDocumentHint" aria-live="polite"></div>
        </footer>
      </section>`;
    document.body.appendChild(modal);
    modal.addEventListener('click',event=>{if(event.target===modal)closeViewer();});
    modal.addEventListener('click',event=>{
      const action=event.target.closest('[data-document-action]')?.dataset.documentAction;
      if(!action)return;
      if(action==='close'||action==='cancel'){closeViewer();return;}
      if(action==='save'){saveActive();return;}
      if(action==='print'){printActive();}
    });
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&active)closeViewer();});
  }

  function closeViewer(){
    const modal=document.getElementById('aibosDocumentViewer');
    if(modal)modal.classList.remove('open');
    document.body.style.overflow=active?.previousOverflow||'';
    if(active?.observer)active.observer.disconnect();
    if(active?.url)URL.revokeObjectURL(active.url);
    active=null;
  }

  function setHint(message){const el=document.getElementById('aibosDocumentHint');if(el)el.textContent=message||'';}
  function frameFor(preview){
    const frame=document.createElement('iframe');
    frame.id='aibosDocumentFrame';
    frame.title='Document preview';
    frame.setAttribute('sandbox','allow-same-origin allow-modals');
    frame.srcdoc=preview;
    document.getElementById('aibosDocumentPreview').replaceChildren(frame);
    active.frame=frame;
    return frame;
  }
  function previewHtml(title,body){
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>body{font:14px system-ui,Arial,sans-serif;color:#172033;padding:18px;margin:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px ui-monospace,monospace}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #d1d5db;padding:6px;text-align:left}h1,h2,h3{color:#010080}</style></head><body>'+body+'</body></html>';
  }

  async function renderPreview(blob,filename,docSession){
    const host=document.getElementById('aibosDocumentPreview');
    if(active!==docSession||!host)return;
    const type=String(blob.type||'').toLowerCase();
    const ext=String(filename||'').split('.').pop().toLowerCase();
    setHint(t('Preview is ready. Choose Print or Save; Cancel and Close return to the app.','Aperçu prêt. Choisissez Imprimer ou Enregistrer ; Annuler et Fermer ramènent à l’application.','Inyandiko yiteguye kurebwa. Hitamo Gucapa cyangwa Kubika; Hagarika na Funga bigusubiza muri porogaramu.','Onyesho liko tayari. Chagua Chapisha au Hifadhi; Ghairi na Funga hurudi kwenye programu.'));
    if(type.includes('pdf')||ext==='pdf'){
      host.innerHTML='<div id="aibosDocumentPages"></div>';
      const pages=document.getElementById('aibosDocumentPages');
      try{
        if(typeof window.ensurePdfJs!=='function')throw new Error('PDF preview service unavailable');
        const pdfjs=await window.ensurePdfJs();
        const pdf=await pdfjs.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;
        const pageCount=Math.min(pdf.numPages,30),pending=[];
        for(let pageNumber=1;pageNumber<=pageCount;pageNumber++){
          if(active!==docSession)return;
          const page=await pdf.getPage(pageNumber);
          const base=page.getViewport({scale:1});
          const scale=Math.min(1.35,Math.max(.65,Math.min(860/base.width,1.35)));
          const viewport=page.getViewport({scale});
          const wrap=document.createElement('div');
          const canvas=document.createElement('canvas');
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          wrap.appendChild(canvas);
          const label=document.createElement('div');label.className='page-label';label.textContent='Page '+pageNumber+' of '+pdf.numPages;
          wrap.appendChild(label);pages.appendChild(wrap);
          pending.push({page,canvas,viewport,rendering:false,rendered:false});
        }
        const renderOne=async item=>{
          if(item.rendered||item.rendering)return;
          item.rendering=true;
          try{await item.page.render({canvasContext:item.canvas.getContext('2d'),viewport:item.viewport}).promise;item.rendered=true;}
          catch(error){console.warn('[AIBOS PDF page render]',error);}
          finally{item.rendering=false;}
        };
        // Render the first page immediately. Later pages render only as the
        // user scrolls near them, avoiding a large synchronous render burst.
        if(pending[0])await renderOne(pending[0]);
        if(active!==docSession)return;
        if('IntersectionObserver' in window){
          const observer=new IntersectionObserver(entries=>{
            if(active!==docSession){observer.disconnect();return;}
            entries.forEach(entry=>{
              if(!entry.isIntersecting)return;
              const item=pending.find(x=>x.canvas===entry.target);
              if(item){observer.unobserve(entry.target);renderOne(item);}
            });
          },{root:host,rootMargin:'650px 0px'});
          docSession.observer=observer;
          pending.slice(1).forEach(item=>observer.observe(item.canvas));
        }else{
          pending.slice(1).forEach((item,index)=>setTimeout(()=>renderOne(item),index*80));
        }
        if(pdf.numPages>pageCount)setHint('Previewing the first '+pageCount+' of '+pdf.numPages+' pages. Save the original for the complete document.');
      }catch(error){
        console.warn('[AIBOS document preview] PDF.js preview failed',error);
        if(active!==docSession)return;
        const frame=document.createElement('iframe');frame.id='aibosDocumentFrame';frame.title='PDF document preview';frame.src=docSession.url;
        host.replaceChildren(frame);active.frame=frame;
        setHint(t('PDF preview could not be rendered here. You can still save the original file.','L’aperçu PDF ne peut pas être affiché ici. Vous pouvez tout de même enregistrer le fichier original.','PDF ntishoboye kugaragara hano. Uracyashobora kubika dosiye y’umwimerere.','Onyesho la PDF halikuweza kuonyeshwa hapa. Bado unaweza kuhifadhi faili asili.'));
      }
      return;
    }
    if(type.startsWith('image/')){
      if(active!==docSession)return;
      const frame=document.createElement('iframe');frame.id='aibosDocumentFrame';frame.title='Image preview';frame.src=docSession.url;host.replaceChildren(frame);active.frame=frame;return;
    }
    if(ext==='xlsx'||ext==='xls'){
      try{
        if(!window.XLSX?.read)throw new Error('Spreadsheet preview library unavailable');
        const wb=window.XLSX.read(new Uint8Array(await blob.arrayBuffer()),{type:'array'});
        const ws=wb.Sheets[wb.SheetNames[0]];
        frameFor(previewHtml(filename,window.XLSX.utils.sheet_to_html(ws)));
      }catch(error){frameFor(previewHtml(filename,'<p>Spreadsheet preview unavailable. Save the file to open it in a spreadsheet app.</p>'));}
      return;
    }
    const raw=await blob.text();
    if(active!==docSession)return;
    if(type.includes('html')||type.includes('msword')||ext==='doc'||ext==='html'){
      frameFor(raw.replace(/^\uFEFF/,''));
    }else{
      frameFor(previewHtml(filename,'<h2>'+esc(filename)+'</h2><pre>'+esc(raw)+'</pre>'));
    }
  }

  function openViewer(blob,filename,save){
    if(!(blob instanceof Blob)){if(typeof window.sheriToast==='function')window.sheriToast('This document could not be previewed.','error');return false;}
    ensureViewer();
    if(active)closeViewer();
    const modal=document.getElementById('aibosDocumentViewer');
    const url=URL.createObjectURL(blob);
    active={blob,filename:String(filename||'AIBOSX-document'),save,url,frame:null,previousOverflow:document.body.style.overflow};
    document.getElementById('aibosDocumentTitle').textContent=active.filename;
    document.getElementById('aibosDocumentPreview').innerHTML='<div style="padding:24px;text-align:center;color:#475569">Preparing preview…</div>';
    modal.classList.add('open');
    document.body.style.overflow='hidden';
    renderPreview(blob,active.filename,active).catch(error=>{console.error('[AIBOS document preview]',error);setHint('Preview unavailable. You can still save the original file.');});
    return true;
  }

  function saveActive(){
    if(!active)return;
    try{
      const result=active.save?.();
      if(result===false)return;
      setHint(t('Save request sent. Follow the device save prompt if one appears.','Demande d’enregistrement envoyée. Suivez la fenêtre de sauvegarde de l’appareil si elle apparaît.','Icyifuzo cyo kubika cyoherejwe. Kurikiza amabwiriza yo kubika kuri telefoni niba agaragaye.','Ombi la kuhifadhi limetumwa. Fuata kidokezo cha kuhifadhi kwenye kifaa ikiwa kitaonekana.'));
    }catch(error){console.error('[AIBOS document save]',error);setHint('Could not save this file. The preview remains open.');}
  }

  function printActive(){
    if(!active)return;
    if(androidWebView()){
      setHint(t('This APK supports its receipt printer only. Full-page bill and report printing needs an Android document-print bridge; the preview stays open.','Cet APK prend uniquement en charge l’impression des reçus. L’impression complète des factures et rapports nécessite le service d’impression Android.','Iyi APK icapa inyemezabuguzi gusa. Gucapa fagitire na raporo bisaba serivisi yihariye ya Android.','APK hii inasaidia uchapishaji wa risiti pekee. Uchapishaji wa bili na ripoti unahitaji huduma ya Android.'));
      if(typeof window.sheriToast==='function')window.sheriToast('Full-page document printing is not available in this installed APK yet.','warning');
      return;
    }
    try{
      if(active.frame?.contentWindow){active.frame.contentWindow.focus();active.frame.contentWindow.print();}
      else window.print();
    }catch(error){console.error('[AIBOS document print]',error);setHint('Printing is unavailable in this browser. The preview remains open.');}
  }

  const saveDownload=window.downloadBlob;
  if(typeof saveDownload==='function'&&!saveDownload.__aibosDocumentViewer){
    const wrapped=function(blob,filename){
      return openViewer(blob,filename,()=>saveDownload.call(this,blob,filename));
    };
    wrapped.__aibosDocumentViewer=true;
    window.downloadBlob=wrapped;
  }
  window.__AIBOSX_DOCUMENT_VIEWER_VERSION='1.0.0';
})();
