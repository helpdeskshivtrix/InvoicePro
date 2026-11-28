function words(n){const a='Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' '),t='_ _ Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
const w=x=>x<20?a[x]:t[Math.floor(x/10)]+(x%10?' '+a[x%10]:'');const h=x=>x>99?a[Math.floor(x/100)]+' Hundred'+(x%100?' '+w(x%100):''):w(x);
let r=Math.floor(n),p=Math.round((n-r)*100),o=[];if(r>=1e7){o.push(h(Math.floor(r/1e7))+' Crore');r%=1e7}if(r>=1e5){o.push(h(Math.floor(r/1e5))+' Lakh');r%=1e5}if(r>=1e3){o.push(h(Math.floor(r/1e3))+' Thousand');r%=1e3}if(r>0||!o.length)o.push(h(r));
return 'INR '+o.join(' ')+(p?' and '+w(p)+' Paise':'')+' Only'}
function calc(inv){const intra=inv.posCode===db.company.stateCode;let T={sub:0,disc:0,tax:0,cgst:0,sgst:0,igst:0,cess:0};
const L=inv.items.map(i=>{const g=(+i.qty||0)*(+i.rate||0),d=r2(g*(+i.disc||0)/100),tv=r2(g-d),gt=r2(tv*(+i.gst||0)/100),c=intra?r2(gt/2):0,s=intra?gt-c:0,ig=intra?0:gt,ce=r2(tv*(+i.cess||0)/100);
T.sub+=g;T.disc+=d;T.tax+=tv;T.cgst+=c;T.sgst+=s;T.igst+=ig;T.cess+=ce;return{tv,c,s,ig,ce,tot:r2(tv+c+s+ig+ce)}});
const raw=r2(T.tax+T.cgst+T.sgst+T.igst+T.cess);T.round=r2(Math.round(raw)-raw);T.grand=raw+T.round;Object.keys(T).forEach(k=>T[k]=r2(T[k]));return{L,T,intra}}
const fy=d=>{const x=new Date(d),y=x.getFullYear()-(x.getMonth()<3?1:0);return y+'-'+String(y+1).slice(2)};
const paidAmt=i=>(i.pays||[]).reduce((a,p)=>a+p.amt,0);
const status=i=>i.status==='cancelled'||i.status==='draft'?i.status:paidAmt(i)>=calc(i).T.grand-0.005?'paid':paidAmt(i)>0?'partial':'unpaid';
