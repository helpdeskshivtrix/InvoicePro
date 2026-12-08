// Copies the web app into www/ and bundles the PDF libraries locally so every build works offline.
const fs=require('fs'),path=require('path'),out='www';
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out+'/lib',{recursive:true});
for(const f of ['index.html','superadmin.html','manifest.json','service-worker.js','css','js','assets'])fs.cpSync(f,path.join(out,f),{recursive:true});
const L={'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js':'lib/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js':'lib/jspdf.plugin.autotable.min.js','https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js':'lib/qrcode.min.js'};
(async()=>{let h=fs.readFileSync(out+'/index.html','utf8'),sw=fs.readFileSync(out+'/service-worker.js','utf8');
for(const [u,p] of Object.entries(L)){const r=await fetch(u);if(!r.ok)throw new Error('Download failed: '+u);fs.writeFileSync(path.join(out,p),Buffer.from(await r.arrayBuffer()));h=h.split(u).join(p);sw=sw.split(u).join('./'+p)}
fs.writeFileSync(out+'/index.html',h);fs.writeFileSync(out+'/service-worker.js',sw);console.log('www ready')})().catch(e=>{console.error(e);process.exit(1)});
