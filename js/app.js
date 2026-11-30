const nav=['Dashboard','Create Invoice','Sales Register','Customers','Products','Reports','Backup','Settings'];
const navIcon={'Dashboard':'▦','Create Invoice':'＋','Sales Register':'▤','Customers':'♙','Products':'◇','Reports':'▥','Backup':'↥','Settings':'⚙'};
const navKey={'Dashboard':'Alt+D','Create Invoice':'Alt+V','Sales Register':'Alt+F5','Customers':'Alt+C','Products':'','Reports':'Alt+G','Backup':'','Settings':''};
let view='Dashboard',cur=null;
function go(v){view=v;if(v==='Create Invoice'&&!cur)cur=newInv();draw()}
function draw(){
  if(typeof isAuthConfigured==='function'&&isAuthConfigured()&&!window.__invoiceProUnlocked){if(typeof initInvoiceProWithAuth==='function')initInvoiceProWithAuth();return;}
  const A=$('#app');
  if(!db.company){A.innerHTML=wizard();return}
  const logoSrc=db.company.logo||'assets/logo.png';
  const cloudCfg=db.set.cloud||{};
  A.innerHTML=`<nav>
    <div class="brand"><img src="${esc(logoSrc)}" alt="InvoicePro ShivTrix"><div><strong>InvoicePro</strong><small>SHIVTRIX · TALLY MODE</small></div></div>
    <div class="nav-label">Gateway</div>
    ${nav.map(n=>`<a class="${n==view?'on':''}" onclick="go('${n}')"><span class="nl"><span class="ni">${navIcon[n]}</span>${n}</span>${navKey[n]?`<span class="hk">${navKey[n]}</span>`:''}</a>`).join('')}
    <div class="nav-foot">Alt+V New Bill · Ctrl+A Save</div>
  </nav>
  <div class="main-wrap">
    <header class="topbar">
      <div class="topbar-title"><span class="co-lbl">${esc(db.company.name||'InvoicePro')}</span> <span class="tag">${esc(view)}</span></div>
      <div class="topbar-actions">
        ${cloudCfg.autoSync&&cloudCfg.driveWebhook?`<span class="tag paid">☁ Sync</span>`:''}
        ${view!=='Create Invoice'?`<button class="sm" onclick="cur=newInv();go('Create Invoice')">+ Bill</button>`:''}
        <button class="s sm" onclick="go('Settings')">⚙</button>
      </div>
    </header>
    <div class="mobile-nav-strip">
      ${nav.map(n=>`<a class="${n==view?'on':''}" onclick="go('${n}')">${n==='Create Invoice'?'+ Bill':n==='Sales Register'?'Register':n}</a>`).join('')}
    </div>
    <main id="m"></main>
  </div>`;
  ({Dashboard:dash,'Create Invoice':invForm,'Sales Register':register,Customers:custs,Products:prods,Reports:reports,Backup:backup,Settings:settings})[view]();
}
const F=(id,l,v='',t='text',x='')=>`<div><label>${l}</label><input id="${id}" type="${t}" value="${esc(v)}" ${x}></div>`;
function dash(){
  const iv=db.invoices.filter(i=>!['draft','cancelled'].includes(status(i))),m=new Date().toISOString().slice(0,7);let S=0,G=0,O=0,M=0,P=0,U=0;
  iv.forEach(i=>{const t=calc(i).T;S+=t.grand;G+=t.cgst+t.sgst+t.igst;O+=t.grand-paidAmt(i);if(i.date.startsWith(m))M+=t.grand;status(i)=='paid'?P++:U++});
  const recent=db.invoices.slice().reverse().slice(0,5);
  $('#m').innerHTML=`<div class="page-head"><div><div class="eyebrow">Gateway of Tally</div><h2>Dashboard</h2></div><span class="tag">${new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</span></div>
  <div class="hero"><div class="eyebrow" style="color:#b9dcff">INVOICEPRO SHIVTRIX</div><h2>${esc(db.company.name||'Your business')}</h2><p>Fast GST billing with Tally shortcuts (Alt+V new bill, Alt+I add row, Ctrl+A save, Ctrl+P PDF).</p><div class="row"><button onclick="cur=newInv();go('Create Invoice')">+ Voucher (Alt+V)</button><button class="s" onclick="go('Products')">Items</button><button class="s" onclick="go('Customers')">Ledgers</button></div></div>
  <div class="section-title"><h3>Summary</h3><span class="subtle">Live register totals</span></div><div class="grid">${[['Sales',inr(S),'↗'],['GST',inr(G),'％'],['Bills',iv.length,'▤'],['Paid',P,'✓'],['Pending',U,'◷'],['Due',inr(O),'!'],['Month',inr(M),'◷']].map(x=>`<div class="card stat"><span><span class="stat-icon">${x[2]}</span> ${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
  <div class="section-title"><h3>Recent vouchers</h3><button class="s sm" onclick="go('Sales Register')">Register (Alt+F5) →</button></div><div class="table-wrap">${recent.length?`<table><thead><tr><th>Voucher</th><th>Date</th><th>Party</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>${recent.map(i=>`<tr><td><b>${esc(i.id||'Draft')}</b></td><td>${esc(i.date)}</td><td>${esc(i.cust?.name||'')}</td><td>${inr(calc(i).T.grand)}</td><td><span class="tag ${status(i)}">${status(i)}</span></td><td><button class="s" onclick="act('${i.uid}','view')">PDF</button></td></tr>`).join('')}</tbody></table>`:`<div class="card empty">No vouchers yet. Press Alt+V to create your first bill.</div>`}</div>`;
}
function settings(){
  const cl=db.set.cloud||{};
  $('#m').innerHTML=`<h2>Settings</h2>
  <div class="card">
    <h3>Voucher &amp; GST Settings</h3>
    <div class="grid-fast">
      ${F('s_pre','Prefix',db.set.prefix)}
      ${F('s_next','Next No.',db.set.next,'number')}
      ${F('s_terms','Terms',db.set.terms)}
      ${F('s_foot','Footer',db.set.footer)}
      ${F('s_upi','UPI ID',db.company.upi||'')}
      <div><label>Turnover</label><select id="s_aato"><option value="lt5" ${db.set.aato=='lt5'||!db.set.aato?'selected':''}>Up to ₹5 Cr</option><option value="gt5" ${db.set.aato=='gt5'?'selected':''}>Above ₹5 Cr</option><option value="gt10" ${db.set.aato=='gt10'?'selected':''}>Above ₹10 Cr</option></select></div>
    </div>
  </div>
  <div class="card">
    <div class="page-head" style="margin-bottom:8px">
      <div><h3 style="margin:0">Google Drive ("InvoicePro") &amp; Gmail Sync</h3></div>
      <button type="button" class="s sm" onclick="showAppsScriptModal()">Apps Script Code</button>
    </div>
    <div class="grid-fast">
      ${F('cl_gmail','Gmail ID',cl.gmailUser||'','email','placeholder="you@gmail.com"')}
      ${F('cl_pass','App Password',cl.gmailAppPass||'','password','placeholder="16-char app pass"')}
      ${F('cl_folder','Drive Folder',cl.driveFolder||'InvoicePro','text')}
      ${F('cl_hook','Apps Script URL',cl.driveWebhook||'','url','placeholder="https://script.google.com/..."')}
      <div><label>Auto-Sync</label><select id="cl_auto"><option value="true" ${cl.autoSync?'selected':''}>ON (Auto)</option><option value="false" ${!cl.autoSync?'selected':''}>OFF (Manual)</option></select></div>
    </div>
  </div>
  <div class="row">
    <button onclick="saveAllSettings()">Save Settings</button>
    <button class="s" onclick="$('#app').innerHTML=wizard(true)">Company Profile &amp; Logo</button>
  </div>`;
}
function saveAllSettings(){
  db.set={
    ...db.set,
    aato:$('#s_aato').value,
    prefix:$('#s_pre').value.trim()||'IP',
    next:Math.max(1,+$('#s_next').value||1),
    terms:$('#s_terms').value,
    footer:$('#s_foot').value,
    cloud:{
      gmailUser:$('#cl_gmail').value.trim(),
      gmailAppPass:$('#cl_pass').value.trim(),
      driveFolder:$('#cl_folder').value.trim()||'InvoicePro',
      driveWebhook:$('#cl_hook').value.trim(),
      autoSync:$('#cl_auto').value==='true'
    }
  };
  db.company.upi=$('#s_upi').value.trim();
  if(save()){alert('Settings saved!');if(typeof initInvoiceProWithAuth==='function')initInvoiceProWithAuth();else draw();}
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js').catch(()=>{});
draw();

window.addEventListener('error',e=>{const a=document.querySelector('#app');if(a&&!a.innerHTML.includes('app-error'))a.insertAdjacentHTML('beforeend',`<div class="app-error" style="position:fixed;bottom:10px;right:10px;max-width:320px;background:#fff1f0;color:#9b2525;border:1px solid #f0c4c1;padding:10px 14px;border-radius:10px;z-index:99;font-size:12px"><b>Error</b>: ${String(e.message||'Reload app.').replace(/[<>]/g,'')} <button class="sm" onclick="location.reload()">Reload</button></div>`)});
