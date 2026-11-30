async function saveOrOpenPdfNative(doc, filename, mode){
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  if(!isNative){
    if(mode==='print'){
      doc.autoPrint();
      window.open(doc.output('bloburl'), '_blank');
    } else if(mode==='view'){
      window.open(doc.output('bloburl'), '_blank');
    } else {
      doc.save(filename);
    }
    return;
  }
  try{
    const FS = cap.Plugins && cap.Plugins.Filesystem;
    const Share = cap.Plugins && cap.Plugins.Share;
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.split(',')[1];
    if(FS){
      if(mode==='save'){
        try{ await FS.mkdir({path:'InvoicePro',directory:'DOCUMENTS',recursive:true}); }catch(e){}
        try{ await FS.writeFile({path:'InvoicePro/'+filename,data:base64,directory:'DOCUMENTS'}); }catch(e){}
      }
      const cacheRes = await FS.writeFile({path:filename,data:base64,directory:'CACHE'});
      if(Share && cacheRes && cacheRes.uri){
        await Share.share({
          title: filename,
          text: mode==='save' ? 'Invoice PDF saved to Documents/InvoicePro/'+filename : 'Preview Invoice PDF',
          url: cacheRes.uri,
          dialogTitle: mode==='save' ? 'Save or Share Invoice PDF' : 'Open PDF with Viewer'
        });
        return;
      }
    }
    doc.save(filename);
  }catch(err){
    try{
      const blob = doc.output('blob');
      const file = new File([blob], filename, {type:'application/pdf'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({files:[file], title:filename});
        return;
      }
    }catch(e){}
    doc.save(filename);
  }
}

function buildInvoicePdfDoc(inv){
  const J=window.jspdf;
  if(!J)return null;
  const d=new J.jsPDF({unit:'mm',format:'a4'}),co=db.company,{L,T,intra}=calc(inv),n2=v=>Number(v).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],fd=s=>{if(!s)return'';const p=s.split('-');return(+p[2])+'-'+MO[+p[1]-1]+'-'+p[0].slice(2)};
  const ln=(a,b,c,e)=>d.line(a,b,c,e),fs=(z,t='normal')=>d.setFont('helvetica',t).setFontSize(z);
  const rup=(x,yb,h)=>{const w=h*.62;d.setLineWidth(.3);ln(x,yb-h,x+w,yb-h);ln(x,yb-h*.7,x+w,yb-h*.7);ln(x,yb-h*.4,x+w*.5,yb-h*.4);ln(x+w*.5,yb-h*.4,x+w*.85,yb-h*.55);ln(x+w*.85,yb-h*.55,x+w*.85,yb-h*.85);ln(x+w*.85,yb-h*.85,x+w*.5,yb-h);ln(x+w*.1,yb-h*.4,x+w*.8,yb);d.setLineWidth(.25);return w+1};
  d.setDrawColor(0);d.setTextColor(0);d.setLineWidth(.25);
  fs(12,'bold');d.text('Tax Invoice',105,10.5,{align:'center'});
  d.rect(10,14,190,91);ln(105,14,105,105);ln(10,44,105,44);ln(10,74,105,74);ln(152.5,14,152.5,89);for(let k=1;k<=6;k++)ln(105,14+12.5*k,200,14+12.5*k);ln(152.5,14,152.5,89);
  const cell=(x,y,l,v)=>{fs(7.5);d.text(l,x+1.5,y+3.8);fs(9,'bold');d.text(String(v||''),x+1.5,y+9.2)};
  [['Invoice No.',inv.id,'Dated',fd(inv.date)],['Delivery Note','','Mode/Terms of Payment',inv.due?'Due '+fd(inv.due):''],['Reference No. & Date.','','Other References',''],["Buyer's Order No.",inv.po,'Dated',''],['Dispatch Doc No.','','Delivery Note Date',''],['Dispatched through',(inv.tr&&inv.tr.veh)||'','Destination',(inv.tr&&inv.tr.place)||'']].forEach((r,i)=>{const y=14+12.5*i;cell(105,y,r[0],r[1]);cell(152.5,y,r[2],r[3])});
  fs(7.5);d.text('Terms of Delivery',106.5,93);const tr=inv.tr||{};fs(7.5);d.text('Place of Supply : '+inv.pos+' (Code : '+inv.posCode+')    Reverse Charge : '+inv.rc,106.5,97);fs(6.5);if(tr.irn)d.text('IRN : '+tr.irn,106.5,100.6);if(tr.ack||tr.ewb)d.text((tr.ack?'Ack No : '+tr.ack+'  Ack Dt : '+dmy(tr.ackDt)+'    ':'')+(tr.ewb?'E-Way Bill No : '+tr.ewb:''),106.5,103.6);

  // Company logo 1.5x bigger (19.5mm x 19.5mm vs 13mm x 13mm)
  if(co.logo){try{const fmt=co.logo.startsWith('data:image/jpeg')?'JPEG':'PNG';d.addImage(co.logo,fmt,84.8,15.0,19.5,19.5)}catch(e){}}
  fs(10.5,'bold');d.text(d.splitTextToSize(co.name,72).slice(0,1),11.5,19.2);fs(7.8);let y=23.5;d.splitTextToSize([co.addr,co.city,co.dist,co.pin].filter(Boolean).join(', '),72).slice(0,2).forEach(t=>{d.text(t,11.5,y);y+=3.7});
  d.text('GSTIN/UIN: '+(co.gstin||''),11.5,y);y+=3.7;d.text('State Name :  '+co.state+', Code : '+co.stateCode,11.5,y);y+=3.7;d.text('E-Mail : '+(co.email||'')+'   Ph : '+co.mob,11.5,y);

  const party=(y0,title,name,addr,gs,st)=>{fs(8);d.text(title,11.5,y0+3.8);fs(9.5,'bold');d.text(name,11.5,y0+8.8);fs(8.3);let y=y0+13.2;d.splitTextToSize(addr||'',90).slice(0,3).forEach(t=>{d.text(t,11.5,y);y+=3.7});d.text('GSTIN/UIN',11.5,y0+22.2);d.text(': '+(gs||''),38,y0+22.2);d.text('State Name',11.5,y0+26.0);d.text(': '+st+', Code : '+ST[st],38,y0+26.0)};
  const c=inv.cust;party(44,'Consignee (Ship to)',c.name,c.ship||c.addr,c.gstin,inv.pos);party(74,'Buyer (Bill to)',c.name,c.addr,c.gstin,inv.pos);

  const cw=[9,71,22,25,24,12,27],xs=[10];cw.forEach((w,i)=>xs.push(xs[i]+w));
  const tx=(lab,rate,amt)=>['',{content:lab,styles:{fontStyle:'bolditalic',halign:'right'}},'','',{content:String(rate),styles:{halign:'right'}},{content:'%',styles:{halign:'left'}},{content:n2(amt),styles:{fontStyle:'bold',halign:'right'}}];
  const B=[];inv.items.forEach((x,i)=>B.push([i+1,{content:x.name+(x.desc?'\n'+x.desc:''),styles:{fontStyle:'bold',fontSize:9.5}},x.hsn,{content:x.qty+' '+x.unit,styles:{fontStyle:'bold',halign:'right',fontSize:9.5}},{content:n2(x.rate),styles:{halign:'right'}},x.unit,{content:n2(+x.qty*+x.rate),styles:{fontStyle:'bold',halign:'right',fontSize:9.5}}]));
  B.push(['','','','','','',{content:'',styles:{minCellHeight:4}}]);
  if(T.disc>0)B.push(['',{content:'Less : Discount',styles:{fontStyle:'bolditalic',halign:'right'}},'','','','',{content:'(-)'+n2(T.disc),styles:{fontStyle:'bold',halign:'right'}}]);
  const g={};inv.items.forEach((x,k)=>{const r=+x.gst,e=g[r]=g[r]||{c:0,s:0,i:0};e.c+=L[k].c;e.s+=L[k].s;e.i+=L[k].ig});
  Object.keys(g).map(Number).sort((a,b)=>a-b).forEach(r=>{if(!r)return;if(intra){B.push(tx('CGST',r/2,g[r].c),tx('SGST',r/2,g[r].s))}else B.push(tx('IGST',r,g[r].i))});
  if(T.cess)B.push(['',{content:'Cess',styles:{fontStyle:'bolditalic',halign:'right'}},'','','','',{content:n2(T.cess),styles:{fontStyle:'bold',halign:'right'}}]);
  if(T.round)B.push(['',{content:'Round Off',styles:{fontStyle:'bolditalic',halign:'right'}},'','','','',{content:(T.round<0?'(-)':'')+n2(Math.abs(T.round)),styles:{fontStyle:'bold',halign:'right'}}]);

  // Slightly higher bottom margin so footer sits cleanly above page edge
  d.autoTable({startY:105,theme:'plain',showHead:'everyPage',head:[['Sl\nNo.','Description of Goods','HSN/SAC','Quantity','Rate','per','Amount']],body:B,margin:{left:10,right:10,top:14,bottom:18},tableWidth:190,
  styles:{font:'helvetica',fontSize:8.5,textColor:0,lineColor:0,cellPadding:{top:1,bottom:1,left:1.5,right:1.5},lineWidth:0,valign:'top'},headStyles:{halign:'center',valign:'middle',fontStyle:'normal',fillColor:255,lineWidth:.25,lineColor:0},
  columnStyles:{0:{cellWidth:9,halign:'center'},1:{cellWidth:71},2:{cellWidth:22},3:{cellWidth:25},4:{cellWidth:24},5:{cellWidth:12},6:{cellWidth:27}},
  didDrawCell:h=>{if(h.section==='body'){const k=h.cell;d.setDrawColor(0);d.setLineWidth(.25);ln(k.x,k.y,k.x,k.y+k.height);if(h.column.index===6)ln(k.x+k.width,k.y,k.x+k.width,k.y+k.height)}}});

  const HS={};inv.items.forEach((x,k)=>{const key=(x.hsn||'')+'|'+x.gst,e=HS[key]=HS[key]||{h:x.hsn||'',r:+x.gst,tv:0,c:0,s:0,i:0};e.tv+=L[k].tv;e.c+=L[k].c;e.s+=L[k].s;e.i+=L[k].ig});const HR=Object.values(HS);
  const bottomLimit=278;
  const FH=8+14+(15+5.2*(HR.length+1))+10+38+6;let yy=d.lastAutoTable.finalY,ye;
  if(yy+FH>bottomLimit){ln(10,yy,200,yy);d.addPage();yy=14;ye=14}else ye=Math.max(yy,bottomLimit-FH);
  d.setLineWidth(.25);xs.forEach(x=>ln(x,yy,x,ye));
  d.rect(10,ye,190,8);xs.slice(1,-1).forEach(x=>ln(x,ye,x,ye+8));fs(9);d.text('Total',xs[2]-1.5,ye+5.4,{align:'right'});
  const us=[...new Set(inv.items.map(x=>x.unit))],tq=inv.items.reduce((a,x)=>a+(+x.qty||0),0);fs(9.5,'bold');d.text(tq+(us.length==1?' '+us[0]:''),xs[4]-1.5,ye+5.5,{align:'right'});
  fs(11,'bold');const gt=n2(T.grand),gw=d.getTextWidth(gt);d.text(gt,198.5,ye+5.8,{align:'right'});rup(198.5-gw-5.2,ye+5.8,2.9);

  let y2=ye+8;d.rect(10,y2,190,14);fs(8);d.text('Amount Chargeable (in words)',11.5,y2+4);fs(8,'italic');d.text('E. & O.E',198.5,y2+4,{align:'right'});fs(10,'bold');d.text(words(T.grand),11.5,y2+10.5);y2+=14;

  const hd=(t,o={})=>({content:t,styles:{halign:'center',valign:'middle'},...o}),tt=T.cgst+T.sgst+T.igst;
  const hb=HR.map(e=>intra?[e.h,n2(e.tv),e.r/2+'%',n2(e.c),e.r/2+'%',n2(e.s),n2(e.c+e.s)]:[e.h,n2(e.tv),e.r+'%',n2(e.i),n2(e.i)]);
  const sm=k=>HR.reduce((a,e)=>a+e[k],0),bd=t=>({content:t,styles:{fontStyle:'bold',halign:'right'}});
  hb.push(intra?[bd('Total'),bd(n2(sm('tv'))),'',bd(n2(sm('c'))),'',bd(n2(sm('s'))),bd(n2(sm('c')+sm('s')))]:[bd('Total'),bd(n2(sm('tv'))),'',bd(n2(sm('i'))),bd(n2(sm('i')))]);
  d.autoTable({startY:y2,theme:'grid',margin:{left:10,right:10},tableWidth:190,styles:{fontSize:8.5,textColor:0,lineColor:0,lineWidth:.25,cellPadding:1.1,halign:'right'},headStyles:{fillColor:255,textColor:0,fontStyle:'normal',lineWidth:.25},
  head:intra?[[hd('HSN/SAC',{rowSpan:2}),hd('Taxable\nValue',{rowSpan:2}),hd('Central Tax',{colSpan:2}),hd('State Tax',{colSpan:2}),hd('Total\nTax Amount',{rowSpan:2})],[hd('Rate'),hd('Amount'),hd('Rate'),hd('Amount')]]:[[hd('HSN/SAC',{rowSpan:2}),hd('Taxable\nValue',{rowSpan:2}),hd('Integrated Tax',{colSpan:2}),hd('Total\nTax Amount',{rowSpan:2})],[hd('Rate'),hd('Amount')]],
  body:hb,columnStyles:intra?{0:{cellWidth:50,halign:'left'},1:{cellWidth:30},2:{cellWidth:14},3:{cellWidth:28},4:{cellWidth:14},5:{cellWidth:28},6:{cellWidth:26}}:{0:{cellWidth:70,halign:'left'},1:{cellWidth:40},2:{cellWidth:20},3:{cellWidth:30},4:{cellWidth:30}}});

  y2=d.lastAutoTable.finalY;d.rect(10,y2,190,9.5);fs(8.5);d.text('Tax Amount (in words)  :',11.5,y2+5.8);const lw=d.getTextWidth('Tax Amount (in words)  :');fs(10,'bold');d.text(words(tt),11.5+lw+3,y2+6.0);y2+=9.5;

  // Footer box (38mm tall):
  // Left box (x=10..110): Bank Details only (NO UPI ID text written; QR is enough), clean separator at y2+16.5, Declaration below at y2+20.5
  const boxH=38;
  d.rect(10,y2,190,boxH);
  d.rect(110,y2,90,boxH);
  ln(10,y2+16.5,110,y2+16.5);

  fs(7.8,'bold');d.text("Company's Bank Details",11.5,y2+3.8);
  fs(7.4);
  d.text(d.splitTextToSize('A/c Holder : '+(co.acn||'-')+'   |   Bank : '+(co.bank||'-'),96).slice(0,1),11.5,y2+8.2);
  d.text(d.splitTextToSize('A/c No. : '+(co.acc||'-')+'   |   IFSC : '+(co.ifsc||'-'),96).slice(0,1),11.5,y2+12.8);

  fs(7.8,'bold');d.text('Declaration',11.5,y2+20.5);
  ln(11.5,y2+21.2,11.5+d.getTextWidth('Declaration'),y2+21.2);
  fs(7.1);
  d.text(d.splitTextToSize('We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',96).slice(0,3),11.5,y2+25.0);

  // Right box (x=110..200):
  // - "for <Company>" at top-right (x=198.5)
  // - Terms on left of right box (x=112, y2+9), and "Authorised Signatory" right below Terms payment line (x=112, y2+22) with zero overlap
  // - QR code + SCAN TO PAY cleanly in its own right column (x=172..196, center=184), with divider at x=168
  const payQr=qrDataUrl(upiPayLink(inv),240);
  const qrColW = payQr ? 30 : 0;
  const leftAreaLeft = 112;
  const leftAreaRight = payQr ? (200 - qrColW - 2) : 198.5;
  const leftAreaWidth = Math.max(30, leftAreaRight - leftAreaLeft);

  fs(8.2,'bold');
  d.text(d.splitTextToSize('for '+co.name, payQr ? 55 : 85).slice(0,1), leftAreaRight, y2+4.5, {align:'right'});
  fs(7.0);
  const termsLines = d.splitTextToSize('Terms: '+(db.set.terms||''), leftAreaWidth).slice(0,2);
  let ty = y2+9.5;
  termsLines.forEach(tl=>{ d.text(tl, leftAreaLeft, ty); ty+=3.5; });

  // Authorised Signatory placed right below Terms payment line (no overlap with QR)
  fs(7.8,'bold');
  d.text('Authorised Signatory', leftAreaLeft, Math.max(ty+4.5, y2+21.0));

  if(payQr){
    d.setDrawColor(215);
    ln(200-qrColW, y2+2, 200-qrColW, y2+boxH-2);
    d.setDrawColor(0);
    const qrCenter = 200 - qrColW/2;
    fs(6.3,'bold');
    d.text('SCAN TO PAY', qrCenter, y2+4.3, {align:'center'});
    d.addImage(payQr, 'PNG', qrCenter-11, y2+5.8, 22, 22);
  }

  // Only "This is a Computer Generated Invoice" — bottom line ("Thank you for your business.") removed
  fs(8.5);
  d.text('This is a Computer Generated Invoice', 105, y2+43.5, {align:'center'});

  const np=d.getNumberOfPages();
  for(let p=1;p<=np;p++){
    d.setPage(p);
    fs(7.5);
    d.text('Page '+p+' of '+np, 200, 285, {align:'right'});
  }
  return d;
}

function pdf(inv,mode){
  const d=buildInvoicePdfDoc(inv);
  if(!d)return alert('PDF library not loaded. Connect to the internet once and retry.');
  const fname=(inv.id||'Invoice').replace(/\//g,'-')+'.pdf';
  saveOrOpenPdfNative(d,fname,mode||'save');
}
