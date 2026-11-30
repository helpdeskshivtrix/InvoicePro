const nav=['Dashboard','Create Invoice','Sales Register','Customers','Products','Reports','Backup','Settings'];
const navIcon={'Dashboard':'▦','Create Invoice':'＋','Sales Register':'▤','Customers':'♙','Products':'◇','Reports':'▥','Backup':'↥','Settings':'⚙'};
let view='Dashboard',cur=null;
function go(v){view=v;if(v==='Create Invoice'&&!cur)cur=newInv();draw()}
function draw(){
  if(typeof isAuthConfigured==='function'&&isAuthConfigured()&&!window.__invoiceProUnlocked){if(typeof initInvoiceProWithAuth==='function')initInvoiceProWithAuth();return;}
  const A=$('#app');
  if(!db.company){A.innerHTML=wizard();return}
  const logoSrc=db.company.logo||'assets/logo.png';
  const cloudCfg=db.set.cloud||{};
  A.innerHTML=`<nav><div class="brand"><img src="${esc(logoSrc)}" alt="InvoicePro ShivTrix"><div><strong>InvoicePro</strong><small>POWERED BY SHIVTRIX</small></div></div><div class="nav-label">Workspace</div>${nav.map(n=>`<a class="${n==view?'on':''}" onclick="go('${n}')"><span class="ni">${navIcon[n]}</span>${n}</a>`).join('')}<div class="nav-foot">InvoicePro ShivTrix · GST billing</div></nav>
  <div class="main-wrap">
    <header class="topbar">
      <div class="topbar-title"><span>${esc(db.company.name||'InvoicePro')}</span> <span class="tag">${esc(view)}</span></div>
      <div class="topbar-actions">
        ${cloudCfg.autoSync&&cloudCfg.driveWebhook?`<span class="tag paid" title="Auto-syncing bills to Drive/${esc(cloudCfg.driveFolder||'InvoicePro')} & Gmail">☁ Drive Sync ON</span>`:''}
        ${view!=='Create Invoice'?`<button class="sm" onclick="cur=newInv();go('Create Invoice')">＋ Fast Bill</button>`:''}
        <button class="s sm" onclick="go('Settings')">⚙</button>
      </div>
    </header>
    <main id="m"></main>
  </div>`;
  ({Dashboard:dash,'Create Invoice':invForm,'Sales Register':register,Customers:custs,Products:prods,Reports:reports,Backup:backup,Settings:settings})[view]();
}
const F=(id,l,v='',t='text',x='')=>`<div><label>${l}</label><input id="${id}" type="${t}" value="${esc(v)}" ${x}></div>`;
function dash(){
  const iv=db.invoices.filter(i=>!['draft','cancelled'].includes(status(i))),m=new Date().toISOString().slice(0,7);let S=0,G=0,O=0,M=0,P=0,U=0;
  iv.forEach(i=>{const t=calc(i).T;S+=t.grand;G+=t.cgst+t.sgst+t.igst;O+=t.grand-paidAmt(i);if(i.date.startsWith(m))M+=t.grand;status(i)=='paid'?P++:U++});
  const recent=db.invoices.slice().reverse().slice(0,5);
  $('#m').innerHTML=`<div class="page-head"><div><div class="eyebrow">Business overview</div><h2>Dashboard</h2></div><span class="tag">${new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</span></div>
  <div class="hero"><div class="eyebrow" style="color:#b9dcff">WELCOME TO INVOICEPRO</div><h2>${esc(db.company.name||'Your business')}</h2><p>Create professional GST invoices in seconds, save PDFs natively, and auto-sync bills to Google Drive &amp; Gmail.</p><div class="row"><button onclick="cur=newInv();go('Create Invoice')">＋ Create new invoice</button><button class="s" onclick="go('Products')">Manage items</button><button class="s" onclick="go('Customers')">Customers</button></div></div>
  <div class="section-title"><h3>At a glance</h3><span class="subtle">Live totals from saved invoices</span></div><div class="grid">${[['Total sales',inr(S),'↗'],['GST collected',inr(G),'％'],['Invoices',iv.length,'▤'],['Paid',P,'✓'],['Unpaid / partial',U,'◷'],['Outstanding',inr(O),'!'],['This month',inr(M),'◷']].map(x=>`<div class="card stat"><span><span class="stat-icon">${x[2]}</span> &nbsp;${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
  <div class="section-title"><h3>Recent invoices</h3><button class="s" onclick="go('Sales Register')">View sales register →</button></div><div class="table-wrap">${recent.length?`<table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>${recent.map(i=>`<tr><td><b>${esc(i.id||'Draft')}</b></td><td>${esc(i.date)}</td><td>${esc(i.cust?.name||'')}</td><td>${inr(calc(i).T.grand)}</td><td><span class="tag ${status(i)}">${status(i)}</span></td><td><button class="s" onclick="act('${i.uid}','view')">Open PDF</button></td></tr>`).join('')}</tbody></table>`:`<div class="card empty">No invoices yet. Create your first invoice to see your business activity here.</div>`}</div>
  <div class="notice" style="margin-top:16px">Your business records &amp; company logo are saved persistently on this device. Configure <b>Google Drive ("InvoicePro" folder) &amp; Gmail App Password</b> in <b>Settings</b> to back up every issued bill automatically.</div>`;
}
function settings(){
  const cl=db.set.cloud||{};
  $('#m').innerHTML=`<h2>Settings</h2>
  <div class="card">
    <h3>Invoice &amp; GST Preferences</h3>
    <div class="grid">
      ${F('s_pre','Invoice prefix',db.set.prefix)}
      ${F('s_next','Next invoice number',db.set.next,'number')}
      ${F('s_terms','Payment terms',db.set.terms)}
      ${F('s_foot','Invoice footer',db.set.footer)}
      ${F('s_upi','UPI ID for payment QR',db.company.upi||'')}
      <div><label>Annual turnover (sets e-invoice and HSN checks)</label><select id="s_aato"><option value="lt5" ${db.set.aato=='lt5'||!db.set.aato?'selected':''}>Up to ₹5 crore</option><option value="gt5" ${db.set.aato=='gt5'?'selected':''}>Above ₹5 crore</option><option value="gt10" ${db.set.aato=='gt10'?'selected':''}>Above ₹10 crore</option></select></div>
    </div>
  </div>

  <div class="card">
    <div class="page-head" style="margin-bottom:10px">
      <div><h3 style="margin:0">Google Drive ("InvoicePro" Folder) &amp; Gmail Auto-Sync</h3><p class="subtle" style="margin:4px 0 0">Automatically saves every issued bill PDF + JSON into your Google Drive folder and emails a copy via Gmail.</p></div>
      <button type="button" class="s sm" onclick="showAppsScriptModal()">Get Apps Script Code</button>
    </div>
    <div class="grid">
      ${F('cl_gmail','Gmail Address',cl.gmailUser||'','email','placeholder="yourname@gmail.com"')}
      ${F('cl_pass','Gmail App Password (16 chars)',cl.gmailAppPass||'','password','placeholder="xxxx xxxx xxxx xxxx"')}
      ${F('cl_folder','Google Drive Folder Name',cl.driveFolder||'InvoicePro','text','placeholder="InvoicePro"')}
      ${F('cl_hook','Google Apps Script Web App URL',cl.driveWebhook||'','url','placeholder="https://script.google.com/macros/s/.../exec"')}
      <div><label>Auto-sync every issued bill</label><select id="cl_auto"><option value="true" ${cl.autoSync?'selected':''}>Enabled (Automatic on Save)</option><option value="false" ${!cl.autoSync?'selected':''}>Disabled (Manual Sync Only)</option></select></div>
    </div>
  </div>

  <div class="row">
    <button onclick="saveAllSettings()">Save all settings</button>
    <button class="s" onclick="$('#app').innerHTML=wizard(true)">Edit company profile &amp; logo</button>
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
  if(save()){alert('Settings saved! Logo, UPI ID, and Drive/Gmail sync preferences are active.');if(typeof initInvoiceProWithAuth==='function')initInvoiceProWithAuth();else draw();}
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js').catch(()=>{});
draw();

window.addEventListener('error',e=>{const a=document.querySelector('#app');if(a&&!a.innerHTML.includes('app-error'))a.insertAdjacentHTML('beforeend',`<div class="app-error" style="position:fixed;bottom:12px;right:12px;max-width:360px;background:#fff1f0;color:#9b2525;border:1px solid #f0c4c1;padding:12px 16px;border-radius:10px;box-shadow:0 6px 24px #0002;z-index:99"><b>Something went wrong</b><br><small>${String(e.message||'Please reload the app.').replace(/[<>]/g,'')}</small><br><button onclick="location.reload()" style="margin-top:8px">Reload app</button></div>`)});
