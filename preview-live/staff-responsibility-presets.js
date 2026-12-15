(function(){
'use strict';
const duties=[
['sales_followup',['Customer follow-up / orders','Suivi des clients et commandes','Gukurikirana abakiriya n’ibitumizwa','Ufuatiliaji wa wateja na maagizo']],
['cash_close',['Daily cash and MoMo closing','Clôture quotidienne de caisse et MoMo','Gufunga amafaranga na MoMo buri munsi','Kufunga hesabu ya fedha na MoMo kila siku']],
['stock_receive',['Receive and verify stock','Réception et vérification du stock','Kwakira no kugenzura ibicuruzwa','Kupokea na kuthibitisha bidhaa']],
['stock_count',['Stock counts and expiry checks','Comptage du stock et contrôle des dates de péremption','Kubara ibicuruzwa no kugenzura igihe bizarangirira','Kuhesabu bidhaa na kuangalia muda wa matumizi']],
['supplier_orders',['Supplier orders and purchasing','Commandes fournisseurs et achats','Gutumiza no kugura ku baranguza','Maagizo kwa wasambazaji na manunuzi']],
['delivery',['Packing, dispatch and delivery confirmation','Emballage, expédition et confirmation de livraison','Gupakira, kohereza no kwemeza ko byagejejwe','Kupakia, kusafirisha na kuthibitisha uwasilishaji']],
['customer_care',['Customer service and returns intake','Service client et réception des retours','Kwita ku bakiriya no kwakira ibigaruwe','Huduma kwa wateja na kupokea bidhaa zilizorejeshwa']],
['credit_collection',['Credit collection and repayment follow-up','Suivi des crédits clients et des remboursements','Gukurikirana imyenda y’abakiriya n’ubwishyu','Ufuatiliaji wa madeni ya wateja na marejesho']],
['supervisor',['Shift supervision and daily checklist','Supervision des équipes et liste de contrôle quotidienne','Gukurikirana abakozi no kugenzura imirimo ya buri munsi','Usimamizi wa zamu na orodha ya ukaguzi wa kila siku']]
];
const words={title:['Suggested duties (combine as needed)','Responsabilités suggérées (à combiner)','Inshingano ushobora guhuza','Majukumu yanayoweza kuunganishwa'],hint:['Duties describe the job; access permissions above still control what the employee can do.','Les responsabilités décrivent le poste ; les autorisations ci-dessus déterminent toujours les actions permises.','Izi nshingano zisobanura akazi; uburenganzira bwatanzwe haruguru ni bwo bugena ibyo umukozi ashobora gukora.','Majukumu yanaeleza kazi; ruhusa zilizo hapo juu ndizo zinazoamua anachoweza kufanya.']};
const lang=()=>{const c=typeof sheriUiLangCode==='function'?sheriUiLangCode():'en';return c==='fr'?1:c==='rw'?2:c==='sw'?3:0};
function add(){const field=document.getElementById('teamResponsibility');if(!field||document.getElementById('teamDutyPresets'))return;const box=document.createElement('div');box.id='teamDutyPresets';box.style.cssText='grid-column:1/-1;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--card)';box.innerHTML='<b id="teamDutyTitle" data-no-translate="1"></b><div class="sub" id="teamDutyHint" data-no-translate="1"></div><div class="formgrid" style="margin-top:8px">'+duties.map(([id,labels])=>'<label><input type="checkbox" data-duty="'+id+'" style="width:auto"> <span data-duty-label="'+id+'" data-no-translate="1">'+labels[0]+'</span></label>').join('')+'</div>';field.closest('div')?.insertAdjacentElement('afterend',box);
function updateLabels(){const i=lang();document.getElementById('teamDutyTitle').textContent=words.title[i];document.getElementById('teamDutyHint').textContent=words.hint[i];for(const [id,labels] of duties){const el=box.querySelector('[data-duty-label="'+id+'"]');if(el)el.textContent=labels[i]}const payroll=document.getElementById('teamPayroll')?.parentElement;const payrollText=payroll&&[...payroll.childNodes].find(n=>n.nodeType===3);if(payrollText)payrollText.nodeValue=' '+['Manage payroll and employee records','Gérer la paie et les dossiers du personnel','Genzura imishahara n’amakuru y’abakozi','Simamia mishahara na kumbukumbu za wafanyakazi'][i]}
box.addEventListener('change',()=>{const i=lang(),selected=[...box.querySelectorAll('[data-duty]:checked')].map(x=>duties.find(d=>d[0]===x.dataset.duty)?.[1][i]).filter(Boolean),allLabels=duties.flatMap(d=>d[1]),old=field.value.split(';').map(x=>x.trim()).filter(x=>x&&!allLabels.includes(x));field.value=[...new Set([...old,...selected])].join('; ')});
document.getElementById('aibosLanguageSelect')?.addEventListener('change',()=>setTimeout(updateLabels,0));window.addEventListener('aibos:languagechange',updateLabels);updateLabels()}

const roleAccess={
 cashier:{teamSalesView:true,teamSales:true,teamCustomerView:true},
 inventory:{teamInventory:true},
 accountant:{teamSalesView:true,teamInventoryCosts:true,teamExpenses:true,teamReports:true,teamFinance:true,teamCustomerView:true,teamSupplierView:true,teamAudit:true},
 manager:{teamSalesView:true,teamSales:true,teamSalesManage:true,teamInventory:true,teamInventoryCosts:true,teamExpenses:true,teamReports:true,teamFinance:true,teamCustomerView:true,teamCustomers:true,teamSupplierView:true,teamSuppliers:true,teamAudit:true,teamManage:true},
 admin:{teamSalesView:true,teamSales:true,teamSalesManage:true,teamInventory:true,teamInventoryCosts:true,teamExpenses:true,teamReports:true,teamFinance:true,teamPayroll:true,teamCustomerView:true,teamCustomers:true,teamSupplierView:true,teamSuppliers:true,teamAudit:true,teamManage:true}
};
function applyCreateRolePreset(role){
 const preset=roleAccess[role];if(!preset)return;
 const ids=['teamSalesView','teamSales','teamSalesManage','teamInventory','teamInventoryCosts','teamExpenses','teamReports','teamFinance','teamPayroll','teamCustomerView','teamCustomers','teamSupplierView','teamSuppliers','teamAudit','teamManage'];
 for(const id of ids){const el=document.getElementById(id);if(el)el.checked=preset[id]===true;}
}
function applyEditRolePreset(role){
 const preset=roleAccess[role];if(!preset)return;
 const permissionMap={teamSalesView:'view_sales',teamSales:'create_sale',teamSalesManage:'manage_sales',teamInventory:'manage_inventory',teamInventoryCosts:'view_inventory_costs',teamExpenses:'manage_expenses',teamReports:'view_financial_reports',teamFinance:'manage_finance',teamPayroll:'manage_payroll',teamCustomerView:'view_customers',teamCustomers:'manage_customers',teamSupplierView:'view_suppliers',teamSuppliers:'manage_suppliers',teamAudit:'view_audit_log',teamManage:'manage_team'};
 const all=document.querySelectorAll('.team-edit-permission');
 for(const [id,key] of Object.entries(permissionMap)){const el=[...all].find(x=>x.value===key);if(el)el.checked=preset[id]===true;}
 const salesView=[...all].find(x=>x.value==='view_sales');if(salesView)salesView.checked=preset.teamSalesView===true||preset.teamSales===true;
 const inventoryView=[...all].find(x=>x.value==='view_inventory');if(inventoryView)inventoryView.checked=preset.teamInventory===true;
 const expenseView=[...all].find(x=>x.value==='view_expenses');if(expenseView)expenseView.checked=preset.teamExpenses===true;
 const customerView=[...all].find(x=>x.value==='view_customers');if(customerView)customerView.checked=preset.teamCustomerView===true||preset.teamCustomers===true;
 const supplierView=[...all].find(x=>x.value==='view_suppliers');if(supplierView)supplierView.checked=preset.teamSupplierView===true||preset.teamSuppliers===true;
}
function bindRolePresets(){
 const create=document.getElementById('teamRole');
 if(create&&!create.dataset.rolePresetBound){create.dataset.rolePresetBound='1';create.addEventListener('change',()=>applyCreateRolePreset(create.value));}
 const edit=document.getElementById('teamEditRole');
 if(edit&&!edit.dataset.rolePresetBound){edit.dataset.rolePresetBound='1';edit.addEventListener('change',()=>applyEditRolePreset(edit.value));}
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add,{once:true});else add();new MutationObserver(add).observe(document.body,{childList:true,subtree:true});
new MutationObserver(bindRolePresets).observe(document.body,{childList:true,subtree:true});bindRolePresets();
})();