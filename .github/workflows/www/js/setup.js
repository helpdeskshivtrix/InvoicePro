function wizard(edit){const c=db.company||{name:'ShivTrix Enterprises',country:'India',terms:db.set.terms,state:'West Bengal',addr:'',mob:'',logo:''};
const logoSrc=c.logo||'assets/logo.png';
return `<div id="wiz" class="card"><h2>${edit?'Company profile':'Set up your company'}</h2><p class="subtle">One-time setup. Your profile &amp; logo are saved persistently on this device and reused automatically for every invoice.</p><div class="notice" style="margin-bottom:16px">Start with your business name and state. All other details are optional now and can be updated anytime in Settings.</div><div class="grid">
${F('c_name','Business name *',c.name)}${F('c_owner','Proprietor',c.owner)}${F('c_addr','Business address',c.addr)}${F('c_city','City',c.city)}${F('c_dist','District',c.dist)}
<div><label>State *</label><select id="c_state" onchange="$('#c_sc').value=ST[this.value]">${stOpts(c.state)}</select></div>${F('c_sc','State code',c.stateCode||ST[c.state],'text','readonly')}
${F('c_pin','PIN code',c.pin)}${F('c_mob','Mobile number',c.mob)}${F('c_email','Email',c.email,'email')}${F('c_gstin','GSTIN',c.gstin)}${F('c_pan','PAN',c.pan)}
<div><label>GST registration</label><select id="c_reg">${['Regular','Composition','Unregistered'].map(x=>`<option ${c.reg==x?'selected':''}>${x}</option>`).join('')}</select></div>
${F('c_bank','Bank name',c.bank)}${F('c_acn','Account name',c.acn)}${F('c_acc','Account number',c.acc)}${F('c_ifsc','IFSC',c.ifsc)}${F('c_upi','UPI ID',c.upi)}
<div><label>Company Logo (auto-saved)</label><input type="file" id="c_logo" accept="image/*" onchange="previewLogoFile(this)">
<div class="logo-preview"><img id="c_logo_prev" src="${esc(logoSrc)}" alt="Logo"><div><small id="c_logo_status">${c.logo?'Custom logo saved':'Using default ShivTrix logo'}</small>${c.logo?`<br><button type="button" class="d sm" style="margin-top:4px" onclick="clearSavedLogo()">Remove custom logo</button>`:''}</div></div></div></div>
<div class="row"><button onclick="saveCo()">Save company profile</button>${edit?`<button class="s" onclick="draw()">Cancel</button>`:''}</div></div>`}
window._pendingLogo=undefined;
function compressLogoToBase64(file){
  return new Promise((resolve,reject)=>{
    const R=new FileReader();
    R.onerror=()=>reject(new Error('Read failed'));
    R.onload=()=>{
      const img=new Image();
      img.onerror=()=>resolve(R.result);
      img.onload=()=>{
        const maxSide=320;
        let w=img.width,h=img.height;
        if(w>maxSide||h>maxSide){
          if(w>=h){h=Math.round(h*(maxSide/w));w=maxSide}
          else{w=Math.round(w*(maxSide/h));h=maxSide}
        }
        const cv=document.createElement('canvas');
        cv.width=w;cv.height=h;
        const ctx=cv.getContext('2d');
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(img,0,0,w,h);
        resolve(cv.toDataURL('image/png'));
      };
      img.src=R.result;
    };
    R.readAsDataURL(file);
  });
}
async function previewLogoFile(inp){
  const f=inp&&inp.files&&inp.files[0];
  if(!f)return;
  try{
    const b64=await compressLogoToBase64(f);
    window._pendingLogo=b64;
    const prev=$('#c_logo_prev'),st=$('#c_logo_status');
    if(prev)prev.src=b64;
    if(st)st.textContent='New logo ready ('+Math.round(b64.length/1024)+' KB)';
  }catch(e){alert('Could not read logo image.')}
}
function clearSavedLogo(){
  window._pendingLogo='';
  if(db.company)db.company.logo='';
  try{localStorage.removeItem(LOGO_K)}catch(e){}
  const prev=$('#c_logo_prev'),st=$('#c_logo_status');
  if(prev)prev.src='assets/logo.png';
  if(st)st.textContent='Logo cleared (will use default)';
}
async function saveCo(){
  const g=i=>$('#c_'+i).value.trim();
  let logoVal=db.company?.logo||localStorage.getItem(LOGO_K)||'';
  if(window._pendingLogo!==undefined)logoVal=window._pendingLogo;
  const f=$('#c_logo')?.files?.[0];
  if(f&&window._pendingLogo===undefined){logoVal=await compressLogoToBase64(f)}
  const c={name:g('name'),owner:g('owner'),addr:g('addr'),city:g('city'),dist:g('dist'),state:g('state'),stateCode:ST[g('state')],pin:g('pin'),mob:g('mob'),email:g('email'),gstin:g('gstin').toUpperCase(),pan:g('pan').toUpperCase(),reg:g('reg'),bank:g('bank'),acn:g('acn'),acc:g('acc'),ifsc:g('ifsc'),upi:g('upi'),logo:logoVal};
  if(!c.name)return alert('Please enter your business name to continue.');
  if(c.gstin&&!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(c.gstin)&&!confirm('GSTIN format looks invalid. Save anyway?'))return;
  window._pendingLogo=undefined;
  db.company=c;
  db.set.terms=db.set.terms||'Payment due within 15 days.';
  if(save()){view='Dashboard';cur=null;draw()}
}
