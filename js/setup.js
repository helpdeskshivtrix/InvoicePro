function wizard(edit){const c=db.company||{name:'ShivTrix Enterprises',country:'India',terms:db.set.terms,state:'West Bengal',addr:'',mob:''};
return `<div id="wiz" class="card"><h2>${edit?'Company profile':'Set up your company'}</h2><p class="subtle">One-time setup. Your profile is saved on this device and reused automatically for every invoice. You can update it later in Settings.</p><div class="notice" style="margin-bottom:16px">Start with your business name and state. All other details are optional now and can be completed later before issuing invoices.</div><div class="grid">
${F('c_name','Business name *',c.name)}${F('c_owner','Proprietor',c.owner)}${F('c_addr','Business address',c.addr)}${F('c_city','City',c.city)}${F('c_dist','District',c.dist)}
<div><label>State *</label><select id="c_state" onchange="$('#c_sc').value=ST[this.value]">${stOpts(c.state)}</select></div>${F('c_sc','State code',c.stateCode||ST[c.state],'text','readonly')}
${F('c_pin','PIN code',c.pin)}${F('c_mob','Mobile number',c.mob)}${F('c_email','Email',c.email,'email')}${F('c_gstin','GSTIN',c.gstin)}${F('c_pan','PAN',c.pan)}
<div><label>GST registration</label><select id="c_reg">${['Regular','Composition','Unregistered'].map(x=>`<option ${c.reg==x?'selected':''}>${x}</option>`).join('')}</select></div>
${F('c_bank','Bank name',c.bank)}${F('c_acn','Account name',c.acn)}${F('c_acc','Account number',c.acc)}${F('c_ifsc','IFSC',c.ifsc)}${F('c_upi','UPI ID',c.upi)}
<div><label>Logo</label><input type="file" id="c_logo" accept="image/*"></div></div>
<div class="row"><button onclick="saveCo()">Save company profile</button>${edit?`<button class="s" onclick="draw()">Cancel</button>`:''}</div></div>`}
function saveCo(){const g=i=>$('#c_'+i).value.trim(),c={name:g('name'),owner:g('owner'),addr:g('addr'),city:g('city'),dist:g('dist'),state:g('state'),stateCode:ST[g('state')],pin:g('pin'),mob:g('mob'),email:g('email'),gstin:g('gstin').toUpperCase(),pan:g('pan').toUpperCase(),reg:g('reg'),bank:g('bank'),acn:g('acn'),acc:g('acc'),ifsc:g('ifsc'),upi:g('upi'),logo:db.company?.logo};
if(!c.name)return alert('Please enter your business name to continue.');
if(c.gstin&&!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(c.gstin)&&!confirm('GSTIN format looks invalid. Save anyway?'))return;
const f=$('#c_logo')?.files?.[0],fin=()=>{db.company=c;db.set.terms=db.set.terms||'Payment due within 15 days.';if(save()){view='Dashboard';cur=null;draw()}};
if(f){const R=new FileReader();R.onload=()=>{c.logo=R.result;fin()};R.readAsDataURL(f)}else fin()}
