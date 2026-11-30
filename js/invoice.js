function upiPayLink(inv){const upi=(db.company?.upi||'').trim();if(!upi)return '';const amount=calc(inv).T.grand.toFixed(2),name=db.company.name||'InvoicePro';const q=new URLSearchParams({pa:upi,pn:name,am:amount,cu:'INR',tn:`Invoice ${inv.id||'New invoice'}`});return 'upi://pay?'+q.toString()}
function qrDataUrl(value,size=160){if(!window.QRCode||!value)return '';const box=document.createElement('div');box.style.cssText='position:fixed;left:-10000px;top:-10000px';document.body.appendChild(box);try{new QRCode(box,{text:value,width:size,height:size,correctLevel:QRCode.CorrectLevel.M});const c=box.querySelector('canvas');return c?c.toDataURL('image/png'):''}catch(e){return ''}finally{box.remove()}}
function newInv(){const d=new Date().toISOString().slice(0,10);return{id:'',date:d,due:'',cust:{name:'',gstin:'',addr:'',ship:'',phone:'',email:'',state:db.company.state},pos:db.company.state,posCode:db.company.stateCode,rc:'No',po:'',items:[{name:'',desc:'',hsn:'',qty:1,unit:'Nos',rate:0,disc:0,gst:18,cess:0}],pays:[],log:[],status:'unpaid'}}

function tallyShortcutBar(){
  return `<div class="tally-bar">
    <b>Tally Keys:</b>
    <button type="button" class="tally-key" onclick="cur=newInv();go('Create Invoice')">Alt+V Voucher</button>
    <button type="button" class="tally-key" onclick="cur.items.push({name:'',hsn:'',qty:1,unit:'Nos',rate:0,disc:0,gst:18,cess:0});rows()">Alt+I +Item</button>
    <button type="button" class="tally-key" onclick="go('Customers')">Alt+C Ledger</button>
    <button type="button" class="tally-key" onclick="go('Sales Register')">Alt+F5 Register</button>
    <button type="button" class="tally-key" onclick="go('Reports')">Alt+G GST</button>
    <button type="button" class="tally-key" onclick="saveInv(false)">Ctrl+A Accept/Save</button>
    <button type="button" class="tally-key" onclick="saveInv(false,'dl')">Ctrl+P PDF</button>
  </div>`;
}

// Global Tally-style keyboard shortcuts (Alt+V, Alt+I, Alt+C, Alt+F5, Alt+G, Ctrl+A, Ctrl+P)
if(!window.__tallyKeysBound){
  window.__tallyKeysBound = true;
  document.addEventListener('keydown', function(e){
    if(!db || !db.company) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isInput = tag === 'input' || tag === 'textarea' || tag === 'select';
    if(e.altKey && !e.ctrlKey && !e.metaKey){
      const k = String(e.key || '').toLowerCase();
      if(k === 'v'){ e.preventDefault(); cur = newInv(); go('Create Invoice'); }
      else if(k === 'c'){ e.preventDefault(); go('Customers'); }
      else if(k === 'g'){ e.preventDefault(); go('Reports'); }
      else if(k === 'd'){ e.preventDefault(); go('Dashboard'); }
      else if(k === 'i' && view === 'Create Invoice' && Array.isArray(cur?.items)){
        e.preventDefault();
        cur.items.push({name:'',hsn:'',qty:1,unit:'Nos',rate:0,disc:0,gst:18,cess:0});
        rows();
      }
      else if(e.key === 'F5'){ e.preventDefault(); go('Sales Register'); }
    }
    if((e.ctrlKey || e.metaKey) && !e.altKey){
      const k = String(e.key || '').toLowerCase();
      if(k === 'a' && view === 'Create Invoice' && !isInput){
        e.preventDefault();
        saveInv(false);
      } else if(k === 'p' && view === 'Create Invoice'){
        e.preventDefault();
        saveInv(false,'dl');
      }
    }
  });
}

function invForm(){
  const v=cur,c=v.cust;
  const custChips=db.customers.slice(0,5).map((x,i)=>`<button type="button" class="chip" onclick="pickC(${i})">${esc(x.name)}</button>`).join('');
  const prodChips=db.products.slice(0,6).map((x,i)=>`<button type="button" class="chip" onclick="quickAddProd(${i})">+ ${esc(x.name)} (${inr(x.price)})</button>`).join('');
  const prodOpts=db.products.map(p=>`<option value="${esc(p.name)}">${esc(p.hsn||'')} · ${inr(p.price)} (${p.gst}%)</option>`).join('');
  $('#m').innerHTML=`<div class="page-head"><div><div class="eyebrow">Sales Voucher (F8)</div><h2>${v.id?'Edit '+esc(v.id):'New Invoice'}</h2></div><div class="row" style="margin:0"><button onclick="saveInv(false)">Save (Ctrl+A)</button><div class="act-menu" id="invSaveMenu"><button type="button" class="s" onclick="toggleMenu('invSaveMenu',event)">More ▾</button><div class="act-drop"><button type="button" onclick="saveInv(false,'dl')">Save &amp; PDF (Ctrl+P)</button><button type="button" onclick="saveInv(false,'view')">Save &amp; Preview PDF</button><button type="button" onclick="saveInv(false,'cloud')">Save &amp; Sync Drive/Gmail</button><div class="act-sep"></div><button type="button" onclick="saveInv(true)">Save as Draft</button><button type="button" class="danger" onclick="cur=null;go('Sales Register')">Discard</button></div></div></div></div>
  ${tallyShortcutBar()}

  <div class="card">
    ${custChips?`<div class="quick-chips"><span class="subtle" style="font-weight:700">Party:</span>${custChips}</div>`:''}
    <div class="grid-fast" style="margin-top:6px">
      <div><label>Party / Ledger</label><select onchange="pickC(this.value)"><option value="">— Select —</option>${db.customers.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join('')}</select></div>
      ${F('k_name','Customer *',c.name,'text','placeholder="Party name" oninput="cur.cust.name=this.value"')}
      ${F('k_gstin','GSTIN',c.gstin,'text','placeholder="Optional" oninput="cur.cust.gstin=this.value.toUpperCase();cmpDraw()"')}
      <div><label>Place of Supply</label><select onchange="cur.pos=this.value;cur.posCode=ST[this.value];tot()">${stOpts(v.pos)}</select></div>
      ${F('i_date','Date',v.date,'date','onchange="cur.date=this.value"')}
      ${F('k_ph','Phone',c.phone,'text','placeholder="Mobile" oninput="cur.cust.phone=this.value"')}
    </div>
    <details class="collapsible" style="margin-top:10px;margin-bottom:0" ${(c.addr||c.ship||c.email||v.due||v.po)?'open':''}>
      <summary>More Party &amp; Voucher Fields</summary>
      <div class="grid-fast" style="margin-top:8px">
        ${F('k_addr','Billing Addr',c.addr,'text','oninput="cur.cust.addr=this.value"')}
        ${F('k_ship','Ship To',c.ship,'text','oninput="cur.cust.ship=this.value"')}
        ${F('k_em','Email',c.email,'email','oninput="cur.cust.email=this.value"')}
        ${F('i_due','Due Date',v.due,'date','onchange="cur.due=this.value"')}
        ${F('i_po','Order / Ref',v.po,'text','onchange="cur.po=this.value"')}
        <div><label>Rev. Charge</label><select onchange="cur.rc=this.value"><option ${v.rc=='No'?'selected':''}>No</option><option ${v.rc=='Yes'?'selected':''}>Yes</option></select></div>
      </div>
    </details>
  </div>

  <div class="card">
    ${prodChips?`<div class="quick-chips" style="margin-bottom:6px"><span class="subtle" style="font-weight:700">Quick Item:</span>${prodChips}</div>`:''}
    <datalist id="prodList">${prodOpts}</datalist>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>Item</th><th>HSN</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Disc%</th><th>GST%</th><th class="r">Taxable</th><th class="r">Total</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>
    <div class="row">
      <button type="button" class="s sm" onclick="cur.items.push({name:'',hsn:'',qty:1,unit:'Nos',rate:0,disc:0,gst:18,cess:0});rows()">+ Row (Alt+I)</button>
      <select id="pp" style="max-width:210px" onchange="pickP(this.value)"><option value="">+ Catalog item…</option>${db.products.map((x,i)=>`<option value="${i}">${esc(x.name)} — ${inr(x.price)}</option>`).join('')}</select>
      <button type="button" class="s sm" onclick="saveProds()">Save to Catalog</button>
    </div>
    <div id="tot"></div>
  </div>

  <details class="collapsible" ${(v.tr&&(v.tr.veh||v.tr.ewb||v.tr.irn||v.tr.pin))?'open':''}>
    <summary>E-Way Bill, Transport &amp; e-Invoice</summary>
    <div style="margin-top:8px">${cmpCard(true)}</div>
  </details>

  <div class="card payment-qr-card"><div class="row" style="align-items:center;margin:0"><div id="invoiceQr" style="background:#fff;padding:6px;border-radius:10px;min-width:130px;min-height:130px"></div><div><b>UPI QR · ${esc(v.id||'New')}</b><p style="margin:4px 0">Payable: <b id="qrAmount">${inr(calc(v).T.grand)}</b></p><small>${db.company.upi?esc(db.company.upi):'Set UPI ID in Settings'}</small></div></div></div>

  <div class="row">
    <button onclick="saveInv(false)">Save Invoice</button>
    <button class="s" onclick="saveInv(false,'dl')">Save &amp; PDF</button>
    <button class="s" onclick="saveInv(true)">Draft</button>
    <button class="d" onclick="cur=null;go('Sales Register')">Discard</button>
  </div>`;
  rows();
}

function pickC(i){if(i==='')return;const x=db.customers[i];cur.cust={...x};if(x.state&&ST[x.state]){cur.pos=x.state;cur.posCode=ST[x.state]}invForm()}

function quickAddProd(i){
  const p=db.products[i];
  if(!p)return;
  const last=cur.items[cur.items.length-1];
  if(last && !last.name && (!last.rate || last.rate===0)){
    Object.assign(last,{name:p.name,hsn:p.hsn||'',qty:1,unit:p.unit||'Nos',rate:+p.price||0,disc:0,gst:+p.gst||18,cess:0});
  }else{
    const existing=cur.items.find(it=>it.name===p.name && +it.rate===+p.price);
    if(existing){existing.qty=(+existing.qty||0)+1}
    else{cur.items.push({name:p.name,hsn:p.hsn||'',qty:1,unit:p.unit||'Nos',rate:+p.price||0,disc:0,gst:+p.gst||18,cess:0})}
  }
  rows();
}

function pickP(i){if(i==='')return;quickAddProd(+i);const sel=$('#pp');if(sel)sel.value='';}

function onItemNameInput(i,val){
  cur.items[i].name=val;
  const match=db.products.find(p=>p.name.toLowerCase()===val.trim().toLowerCase());
  if(match){
    cur.items[i].hsn=match.hsn||'';
    cur.items[i].rate=+match.price||0;
    cur.items[i].unit=match.unit||'Nos';
    cur.items[i].gst=+match.gst||18;
    rows();
    return;
  }
  tot();
}

function rows(){
  const f=(i,k,t='text',w='',extra='')=>`<input type="${t}" value="${esc(cur.items[i][k])}" ${w?`style="width:${w}"`:''} step="any" ${extra} oninput="cur.items[${i}].${k}=${t=='number'?'+':''}this.value;tot()">`;
  $('#rows').innerHTML=cur.items.map((x,i)=>`<tr>
    <td>${i+1}</td>
    <td><input type="text" list="prodList" placeholder="Item" value="${esc(x.name)}" style="min-width:130px" oninput="onItemNameInput(${i},this.value)"></td>
    <td>${f(i,'hsn','text','68px')}</td>
    <td>${f(i,'qty','number','54px')}</td>
    <td>${f(i,'unit','text','50px')}</td>
    <td>${f(i,'rate','number','76px')}</td>
    <td>${f(i,'disc','number','48px')}</td>
    <td><input list="gl" type="number" step="any" value="${x.gst}" style="width:54px" oninput="cur.items[${i}].gst=+this.value;tot()"></td>
    <td class="r" id="tv${i}"></td>
    <td class="r" id="tt${i}"></td>
    <td><button type="button" class="d" onclick="cur.items.splice(${i},1);if(!cur.items.length)cur.items.push({name:'',hsn:'',qty:1,unit:'Nos',rate:0,disc:0,gst:18,cess:0});rows()">×</button></td>
  </tr>`).join('')+'<datalist id="gl"><option>0<option>0.1<option>0.25<option>3<option>5<option>12<option>18<option>28</datalist>';
  tot();
}

function tot(){
  cmpDraw();
  const r=calc(cur),T=r.T;
  r.L.forEach((l,i)=>{const a=$('#tv'+i),b=$('#tt'+i);if(a){a.textContent=inr(l.tv);b.textContent=inr(l.tot)}});
  $('#tot').innerHTML=`<table style="max-width:340px;margin-left:auto;margin-top:8px;min-width:260px">${[['Subtotal',T.sub],['Discount',T.disc],['Taxable',T.tax],...(r.intra?[['CGST',T.cgst],['SGST',T.sgst]]:[['IGST',T.igst]]),...(T.cess?[['Cess',T.cess]]:[]),['Round Off',T.round]].map(x=>`<tr><td>${x[0]}</td><td class="r">${inr(x[1])}</td></tr>`).join('')}<tr><th>Grand Total</th><th class="r">${inr(T.grand)}</th></tr></table><p style="text-align:right;color:var(--mut);font-size:11.5px;margin:4px 0 0">${words(T.grand)}</p>`;
  const q=$('#invoiceQr');
  if(q){
    q.innerHTML='';
    const link=upiPayLink(cur);
    if(link&&window.QRCode)new QRCode(q,{text:link,width:120,height:120,correctLevel:QRCode.CorrectLevel.M});
    else q.innerHTML='<div style="padding:10px;color:#64748b;font-size:11px">Add UPI in Settings</div>';
    const a=$('#qrAmount');if(a)a.textContent=inr(T.grand);
  }
}

async function saveInv(draft,then){
  const v=cur;
  if(!v.cust.name.trim())return alert('Enter customer name.');
  if(!v.items.some(i=>i.name&&i.qty>0))return alert('Add at least one item.');
  const gs=v.cust.gstin;
  if(gs&&!gstinOk(gs)&&!confirm('Customer GSTIN looks invalid. Continue?'))return;
  if(!v.id&&!draft||(v.id&&v.status==='draft'&&!draft)){
    const n=String(db.set.next++).padStart(4,'0');
    v.id=`${db.set.prefix}/${fy(v.date)}/${n}`;
    v.log.push(new Date().toLocaleString()+' issued');
  }else if(draft&&!v.id){
    v.id='DRAFT-'+Date.now();
    v.log.push(new Date().toLocaleString()+' draft saved');
  }else{
    v.log.push(new Date().toLocaleString()+' edited');
  }
  v.status=draft?'draft':'unpaid';
  const i=db.invoices.findIndex(x=>x.uid&&x.uid===v.uid);
  v.uid=v.uid||Date.now()+'';
  if(i>=0)db.invoices[i]=v;else db.invoices.push(v);
  save();
  const x=v;
  cur=null;
  if(then==='dl')pdf(x,'save');
  else if(then==='view')pdf(x,'view');
  if(!draft && (then==='cloud' || (db.set.cloud && db.set.cloud.autoSync))){
    if(typeof syncInvoiceToCloud==='function')syncInvoiceToCloud(x, then==='cloud');
  }
  go('Sales Register');
}

function toggleMenu(id,ev){
  if(ev)ev.stopPropagation();
  const target=document.getElementById(id);
  const drop=target?target.querySelector('.act-drop'):null;
  const wasOpen=target&&target.classList.contains('open');
  document.querySelectorAll('.act-menu.open').forEach(m=>m.classList.remove('open'));
  if(target && !wasOpen){
    target.classList.add('open');
    if(drop && ev && ev.currentTarget){
      const rect=ev.currentTarget.getBoundingClientRect();
      drop.style.top=Math.min(window.innerHeight-240,rect.bottom+4)+'px';
    }
  }
}
document.addEventListener('click',()=>document.querySelectorAll('.act-menu.open').forEach(m=>m.classList.remove('open')));

function register(){
  const q=(window.q||'').toLowerCase(),L=db.invoices.filter(i=>(i.id+i.cust.name+i.cust.gstin).toLowerCase().includes(q)).slice().reverse();
  $('#m').innerHTML=`<div class="page-head"><div><div class="eyebrow">Day Book / Register</div><h2>Sales register</h2></div><button onclick="cur=newInv();go('Create Invoice')">+ Voucher (Alt+V)</button></div>
  ${tallyShortcutBar()}
  <input placeholder="Search invoice, party, GSTIN" value="${esc(window.q||'')}" oninput="window.q=this.value;register();this.focus()" style="max-width:300px;margin-bottom:10px">
  <div class="table-wrap"><table><thead><tr><th>Voucher</th><th>Date</th><th>Party</th><th>GSTIN</th><th class="r">Taxable</th><th class="r">GST</th><th class="r">Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>${L.map(i=>{
    const t=calc(i).T,s=status(i),u=i.uid,mId='m_'+u;
    return`<tr>
      <td><b>${esc(i.id)}</b>${i.cloudSynced?' <span title="Synced" style="color:#138a59">☁</span>':''}</td>
      <td>${i.date}</td>
      <td>${esc(i.cust.name)}</td>
      <td>${esc(i.cust.gstin)}</td>
      <td class="r">${inr(t.tax)}</td>
      <td class="r">${inr(t.cgst+t.sgst+t.igst)}</td>
      <td class="r"><b>${inr(t.grand)}</b></td>
      <td><span class="tag ${s=='partially'?'partial':s}">${s}</span></td>
      <td style="white-space:nowrap">
        <button class="s" onclick="act('${u}','pdf')">PDF</button>
        <button class="s" onclick="act('${u}','view')">View</button>
        <div class="act-menu" id="${mId}">
          <button type="button" class="s" onclick="toggleMenu('${mId}',event)">More ▾</button>
          <div class="act-drop">
            <button type="button" onclick="act('${u}','cloud')">Sync Drive &amp; Gmail</button>
            <button type="button" onclick="act('${u}','print')">Print</button>
            ${s!='cancelled'?`<button type="button" onclick="act('${u}','edit')">Edit</button>
            <button type="button" onclick="act('${u}','pay')">Record Payment</button>
            <button type="button" onclick="act('${u}','markpaid')">Mark Paid</button>
            <button type="button" onclick="act('${u}','markunpaid')">Mark Unpaid</button>`:''}
            <button type="button" onclick="act('${u}','dup')">Duplicate</button>
            <div class="act-sep"></div>
            <button type="button" onclick="act('${u}','ewb')">E-Way Bill JSON</button>
            <button type="button" onclick="act('${u}','einv')">e-Invoice JSON</button>
            <div class="act-sep"></div>
            ${s=='draft'?`<button type="button" class="danger" onclick="act('${u}','del')">Delete Draft</button>`:s!='cancelled'?`<button type="button" class="danger" onclick="act('${u}','cancel')">Cancel</button>`:''}
          </div>
        </div>
      </td>
    </tr>`;
  }).join('')||'<tr><td colspan="9">No vouchers yet.</td></tr>'}</tbody></table></div>`;
}

function act(u,a){
  const i=db.invoices.find(x=>x.uid===u);if(!i)return;const now=new Date().toLocaleString();
  if(a=='view')return pdf(i,'view');
  if(a=='pdf')return pdf(i,'save');
  if(a=='print')return pdf(i,'print');
  if(a=='cloud')return typeof syncInvoiceToCloud==='function'?syncInvoiceToCloud(i,true):alert('Cloud sync module not loaded.');
  if(a=='ewb')return ewbExport(i);
  if(a=='einv')return einvExport(i);
  if(a=='edit'){cur=JSON.parse(JSON.stringify(i));return go('Create Invoice')}
  if(a=='dup'){const c=JSON.parse(JSON.stringify(i));c.id='';c.uid='';c.pays=[];c.log=[];c.status='unpaid';c.cloudSynced=false;c.date=new Date().toISOString().slice(0,10);cur=c;return go('Create Invoice')}
  if(a=='pay'){const due=calc(i).T.grand-paidAmt(i),n=prompt('Amount received (balance '+inr(due)+')',due.toFixed(2));if(n&&+n>0){i.pays=i.pays||[];i.pays.push({amt:Math.min(+n,due),date:now});i.log.push(now+' payment '+inr(Math.min(+n,due)))}}
  if(a=='markpaid'){const due=Math.max(0,calc(i).T.grand-paidAmt(i));if(due>0){i.pays=i.pays||[];i.pays.push({amt:due,date:now,method:'Marked paid'});i.log.push(now+' marked paid; balance '+inr(due)+' recorded as received')}}
  if(a=='markunpaid'&&confirm('Reset recorded payments for '+i.id+' and mark it unpaid?')){i.pays=[];i.log.push(now+' payment records reset; marked unpaid')}
  if(a=='cancel'&&confirm('Cancel '+i.id+'? The record and number are kept for audit.')){i.status='cancelled';i.log.push(now+' cancelled')}
  if(a=='del'&&confirm('Delete draft?'))db.invoices=db.invoices.filter(x=>x!==i);
  save();register();
}
