const K='shivtrix-gst-v1',ST={"Andaman & Nicobar":"35","Andhra Pradesh":"37","Arunachal Pradesh":"12","Assam":"18","Bihar":"10","Chandigarh":"04","Chhattisgarh":"22","Delhi":"07","Goa":"30","Gujarat":"24","Haryana":"06","Himachal Pradesh":"02","Jammu & Kashmir":"01","Jharkhand":"20","Karnataka":"29","Kerala":"32","Ladakh":"38","Madhya Pradesh":"23","Maharashtra":"27","Manipur":"14","Meghalaya":"17","Mizoram":"15","Nagaland":"13","Odisha":"21","Puducherry":"34","Punjab":"03","Rajasthan":"08","Sikkim":"11","Tamil Nadu":"33","Telangana":"36","Tripura":"16","Uttar Pradesh":"09","Uttarakhand":"05","West Bengal":"19"};
const DEFAULT_DB={company:null,customers:[],products:[],invoices:[],set:{prefix:'IP',next:1,terms:'Payment due within 15 days.',footer:'Thank you for your business.'}};
let db;try{db=JSON.parse(localStorage.getItem(K)||'null')}catch(e){db=null}
db={...DEFAULT_DB,...(db&&typeof db==='object'?db:{})};db.customers=Array.isArray(db.customers)?db.customers:[];db.products=Array.isArray(db.products)?db.products:[];db.invoices=Array.isArray(db.invoices)?db.invoices:[];db.set={...DEFAULT_DB.set,...(db.set||{})};if(db.company){db.company.state=db.company.state||'West Bengal';db.company.stateCode=db.company.stateCode||ST[db.company.state]||'19';db.company.name=db.company.name||'My Business';}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(db));return true}catch(e){console.error('InvoicePro storage error',e);alert('Could not save data in this browser. Please enable site storage and download a backup.');return false}};
const $=s=>document.querySelector(s),inr=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const stOpts=(v)=>Object.keys(ST).map(s=>`<option ${s==v?'selected':''}>${s}</option>`).join('');

let __cfSyncTimer = null;
const __origSave = save;
window.save = function() {
  const ok = __origSave();
  if (ok && typeof syncClientDbToCloudflare === 'function') {
    clearTimeout(__cfSyncTimer);
    __cfSyncTimer = setTimeout(() => syncClientDbToCloudflare(true), 2500);
  }
  return ok;
};
