const K='shivtrix-gst-v1',ST={"Andaman & Nicobar":"35","Andhra Pradesh":"37","Arunachal Pradesh":"12","Assam":"18","Bihar":"10","Chandigarh":"04","Chhattisgarh":"22","Delhi":"07","Goa":"30","Gujarat":"24","Haryana":"06","Himachal Pradesh":"02","Jammu & Kashmir":"01","Jharkhand":"20","Karnataka":"29","Kerala":"32","Ladakh":"38","Madhya Pradesh":"23","Maharashtra":"27","Manipur":"14","Meghalaya":"17","Mizoram":"15","Nagaland":"13","Odisha":"21","Puducherry":"34","Punjab":"03","Rajasthan":"08","Sikkim":"11","Tamil Nadu":"33","Telangana":"36","Tripura":"16","Uttar Pradesh":"09","Uttarakhand":"05","West Bengal":"19"};
let db;try{db=JSON.parse(localStorage.getItem(K))}catch(e){}
db=db||{company:null,customers:[],products:[],invoices:[],set:{prefix:'ST',next:1,terms:'Payment due within 15 days.',footer:'Subject to local jurisdiction.'}};
const save=()=>{try{localStorage.setItem(K,JSON.stringify(db))}catch(e){alert('Storage full or blocked. Export a backup.')}};
const $=s=>document.querySelector(s),inr=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const stOpts=(v)=>Object.keys(ST).map(s=>`<option ${s==v?'selected':''}>${s}</option>`).join('');
