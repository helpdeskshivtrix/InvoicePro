const K='shivtrix-gst-v1',LOGO_K='shivtrix-logo-v1',ST={"Andaman & Nicobar":"35","Andhra Pradesh":"37","Arunachal Pradesh":"12","Assam":"18","Bihar":"10","Chandigarh":"04","Chhattisgarh":"22","Delhi":"07","Goa":"30","Gujarat":"24","Haryana":"06","Himachal Pradesh":"02","Jammu & Kashmir":"01","Jharkhand":"20","Karnataka":"29","Kerala":"32","Ladakh":"38","Madhya Pradesh":"23","Maharashtra":"27","Manipur":"14","Meghalaya":"17","Mizoram":"15","Nagaland":"13","Odisha":"21","Puducherry":"34","Punjab":"03","Rajasthan":"08","Sikkim":"11","Tamil Nadu":"33","Telangana":"36","Tripura":"16","Uttar Pradesh":"09","Uttarakhand":"05","West Bengal":"19"};
const DEFAULT_DB={company:null,customers:[],products:[],invoices:[],set:{prefix:'IP',next:1,terms:'Payment due within 15 days.',footer:'Thank you for your business.',cloud:{gmailUser:'',gmailAppPass:'',driveFolder:'InvoicePro',driveWebhook:'',autoSync:false}}};
let db;try{db=JSON.parse(localStorage.getItem(K)||'null')}catch(e){db=null}
db={...DEFAULT_DB,...(db&&typeof db==='object'?db:{})};
db.customers=Array.isArray(db.customers)?db.customers:[];
db.products=Array.isArray(db.products)?db.products:[];
db.invoices=Array.isArray(db.invoices)?db.invoices:[];
db.set={...DEFAULT_DB.set,...(db.set||{})};
db.set.cloud={...DEFAULT_DB.set.cloud,...(db.set.cloud||{})};
if(db.company){
  db.company.state=db.company.state||'West Bengal';
  db.company.stateCode=db.company.stateCode||ST[db.company.state]||'19';
  db.company.name=db.company.name||'My Business';
  const savedLogo=localStorage.getItem(LOGO_K);
  if(savedLogo&&!db.company.logo)db.company.logo=savedLogo;
  if(db.company.logo&&!savedLogo){try{localStorage.setItem(LOGO_K,db.company.logo)}catch(e){}}
}
const save=()=>{
  try{
    if(db.company&&db.company.logo){
      try{localStorage.setItem(LOGO_K,db.company.logo)}catch(e){}
      saveNativeLogo(db.company.logo);
    }
    localStorage.setItem(K,JSON.stringify(db));
    return true;
  }catch(e){
    console.error('InvoicePro storage error',e);
    alert('Storage limit reached or blocked. Try using a smaller company logo image (<300 KB) and download a backup.');
    return false;
  }
};
async function saveNativeLogo(dataUrl){
  try{
    const cap=window.Capacitor;
    if(!cap||!cap.isNativePlatform||!cap.isNativePlatform())return;
    const FS=cap.Plugins&&cap.Plugins.Filesystem;
    if(!FS||!dataUrl||!dataUrl.includes(','))return;
    const base64=dataUrl.split(',')[1];
    await FS.writeFile({path:'invoicepro_company_logo.png',data:base64,directory:'DATA'});
  }catch(e){console.warn('Native logo persist skipped',e)}
}
async function restoreNativeLogo(){
  try{
    if(!db.company||db.company.logo)return;
    const cap=window.Capacitor;
    if(!cap||!cap.isNativePlatform||!cap.isNativePlatform())return;
    const FS=cap.Plugins&&cap.Plugins.Filesystem;
    if(!FS)return;
    const res=await FS.readFile({path:'invoicepro_company_logo.png',directory:'DATA'});
    if(res&&res.data){
      db.company.logo='data:image/png;base64,'+res.data;
      try{localStorage.setItem(LOGO_K,db.company.logo)}catch(e){}
      if(typeof draw==='function')draw();
    }
  }catch(e){}
}
const $=s=>document.querySelector(s),inr=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const stOpts=(v)=>Object.keys(ST).map(s=>`<option ${s==v?'selected':''}>${s}</option>`).join('');
restoreNativeLogo();
