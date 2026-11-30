/* India compliance helpers: GSTIN checksum, e-way bill (Part A) + e-invoice (IRP) JSON export, rule checks.
   These prepare data for the GST portals; the app cannot generate an IRN or e-way bill number itself. */
const GC='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',UQC={nos:'NOS',pcs:'PCS',kg:'KGS',kgs:'KGS',box:'BOX',mtr:'MTR',ltr:'LTR',set:'SET',pair:'PRS',unit:'UNT'};
function gstinOk(g){g=(g||'').toUpperCase();if(!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g))return false;let s=0;for(let i=0;i<14;i++){const p=GC.indexOf(g[i])*(i%2?2:1);s+=Math.floor(p/36)+p%36}return GC[(36-s%36)%36]===g[14]}
const stByCode=c=>Object.keys(ST).find(k=>ST[k]===c),dmy=s=>(s||'').split('-').reverse().join('/'),isSvc=x=>String(x.hsn||'').startsWith('99');
function cmpCard(){cur.tr=cur.tr||{};const t=cur.tr,f=(k,l,ty='text')=>`<div><label>${l}</label><input type="${ty}" value="${esc(t[k]||'')}" oninput="cur.tr.${k}=this.value;cmpDraw()"></div>`;
return `<div class="card"><b>Transport, e-way bill &amp; e-invoice</b><div class="grid" style="margin-top:8px">${f('pin','Destination PIN code')}${f('place','Destination place / city')}${f('veh','Vehicle number')}${f('tid','Transporter GSTIN / ID')}${f('dist','Distance (km)','number')}${f('ewb','E-way bill no. (after portal)')}${f('irn','IRN (after IRP)')}${f('ack','Ack no.')}${f('ackDt','Ack date','date')}</div><div id="cmpmsg" style="margin-top:8px"></div>
<div class="row"><button class="s" onclick="saveInv(false);">Save invoice first, then export from register</button></div></div>`}
function cmpDraw(){const el=$('#cmpmsg');if(!el)return;const v=cur,t=v.tr=v.tr||{},r=calc(v),c=v.cust,A=db.set.aato||'lt5',M=[],ok=x=>M.push('✓ '+x),w=x=>M.push('⚠ '+x);
const goods=v.items.reduce((a,x,i)=>a+(isSvc(x)?0:r.L[i].tv),0),age=(Date.now()-new Date(v.date))/864e5;
if(c.gstin){gstinOk(c.gstin)?ok('Customer GSTIN valid ('+(stByCode(c.gstin.slice(0,2))||'?')+')'):w('Customer GSTIN fails the format/checksum test');if(gstinOk(c.gstin)&&c.gstin.slice(0,2)!==v.posCode)w('Place of supply differs from the GSTIN state; confirm it is correct')}
if(db.company.gstin&&!gstinOk(db.company.gstin))w('Your own GSTIN fails the checksum test');
if(goods>0){if(!r.intra)goods>50000?w('E-way bill needed: inter-state goods worth '+inr(goods)+' exceed ₹50,000'):ok('Inter-state goods under the ₹50,000 e-way bill limit');else w('Intra-state: e-way bill limit is set by each state (often ₹50,000, some higher); check yours')}else ok('Services only: no e-way bill');
if(goods>0&&t.dist>0)w('If an e-way bill is made, validity is '+Math.max(1,Math.ceil(t.dist/200))+' day(s), counted from when Part B (vehicle) is entered');
if(A!='lt5'&&c.gstin)w('E-invoice (IRN) applies to B2B invoices at your turnover: report to the IRP and paste IRN/Ack above');
if(A=='gt10'&&!t.irn&&age>30)w('Invoice is over 30 days old: IRP reporting window may have lapsed');
if(goods>0&&age>180)w('Invoice is over 180 days old: e-way bill generation is likely blocked');
const need=A=='lt5'?4:6;if(v.items.some(x=>x.name&&String(x.hsn||'').length<need))w('HSN/SAC should be at least '+need+' digits at your turnover');
if(String(v.id||'').length>16)w('Invoice number longer than 16 characters: IRP will reject it');
el.innerHTML=M.map(m=>`<div style="color:${m[0]=='✓'?'#1d6b34':'#8a5a00'}">${esc(m)}</div>`).join('')}
function need(l){const m=l.filter(x=>!x[0]).map(x=>x[1]);if(m.length){alert('Fill these first:\n- '+m.join('\n- '));return false}return true}
function ewbJson(i){const co=db.company,c=i.cust,t=i.tr||{},{L,T,intra}=calc(i);
if(!need([[gstinOk(co.gstin),'Your valid GSTIN (Settings)'],[co.pin,'Your PIN code'],[t.pin,'Destination PIN'],[t.dist,'Distance km'],[t.veh||t.tid,'Vehicle number or Transporter ID'],[c.gstin?gstinOk(c.gstin):true,'Valid customer GSTIN (or leave empty for unregistered)']]))return null;
return{version:'1.0.0621',billLists:[{userGstin:co.gstin,supplyType:'O',subSupplyType:1,docType:'INV',docNo:i.id,docDate:dmy(i.date),transType:1,fromGstin:co.gstin,fromTrdName:co.name,fromAddr1:co.addr,fromPlace:co.city||'',fromPincode:+co.pin,fromStateCode:+co.stateCode,actualFromStateCode:+co.stateCode,toGstin:c.gstin||'URP',toTrdName:c.name,toAddr1:c.addr||'',toPlace:t.place||'',toPincode:+t.pin,toStateCode:+i.posCode,actualToStateCode:+i.posCode,totalValue:T.tax,cgstValue:T.cgst,sgstValue:T.sgst,igstValue:T.igst,cessValue:T.cess,totInvValue:T.grand,transporterId:t.tid||'',transDistance:String(t.dist),transMode:1,vehicleNo:(t.veh||'').replace(/\s/g,'').toUpperCase(),vehicleType:'R',itemList:i.items.map((x,k)=>({productName:x.name,productDesc:x.desc||x.name,hsnCode:+x.hsn,quantity:+x.qty,qtyUnit:UQC[String(x.unit).toLowerCase()]||'OTH',cgstRate:intra?x.gst/2:0,sgstRate:intra?x.gst/2:0,igstRate:intra?0:+x.gst,cessRate:+x.cess||0,taxableAmount:L[k].tv}))}]}}
function einvJson(i){const co=db.company,c=i.cust,t=i.tr||{},{L,T,intra}=calc(i);
if(!need([[gstinOk(co.gstin),'Your valid GSTIN'],[gstinOk(c.gstin),'Valid buyer GSTIN (e-invoice is for B2B)'],[co.pin,'Your PIN'],[t.pin,'Buyer PIN (Destination PIN)'],[String(i.id).length<=16,'Invoice number of 16 characters or fewer']]))return null;
return[{Version:'1.1',TranDtls:{TaxSch:'GST',SupTyp:'B2B',RegRev:i.rc=='Yes'?'Y':'N',IgstOnIntra:'N'},DocDtls:{Typ:'INV',No:i.id,Dt:dmy(i.date)},SellerDtls:{Gstin:co.gstin,LglNm:co.name,Addr1:co.addr,Loc:co.city||co.state,Pin:+co.pin,Stcd:co.stateCode},BuyerDtls:{Gstin:c.gstin,LglNm:c.name,Pos:i.posCode,Addr1:c.addr||'-',Loc:t.place||i.pos,Pin:+t.pin,Stcd:c.gstin.slice(0,2)},
ItemList:i.items.map((x,k)=>{const q=+x.qty,g=q*x.rate,d=r2(g*x.disc/100),l=L[k];return{SlNo:String(k+1),PrdDesc:x.name,IsServc:isSvc(x)?'Y':'N',HsnCd:String(x.hsn),Qty:q,Unit:UQC[String(x.unit).toLowerCase()]||'OTH',UnitPrice:+x.rate,TotAmt:r2(g),Discount:d,AssAmt:l.tv,GstRt:+x.gst,IgstAmt:l.ig,CgstAmt:l.c,SgstAmt:l.s,CesRt:+x.cess||0,CesAmt:l.ce,TotItemVal:l.tot}}),
ValDtls:{AssVal:T.tax,CgstVal:T.cgst,SgstVal:T.sgst,IgstVal:T.igst,CesVal:T.cess,RndOffAmt:T.round,TotInvVal:T.grand}}]}
const safe=s=>String(s).replace(/\//g,'-');
function ewbExport(i){const j=ewbJson(i);if(j)dl('EWB-'+safe(i.id)+'.json',JSON.stringify(j,null,1))}
function einvExport(i){const j=einvJson(i);if(j)dl('EINV-'+safe(i.id)+'.json',JSON.stringify(j,null,1))}
