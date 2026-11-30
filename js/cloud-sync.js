/* Google Drive ("InvoicePro" folder) + Gmail (with App Password) Auto-Sync Module */

const APPS_SCRIPT_TEMPLATE = `// Paste into script.google.com -> Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var folderName = data.driveFolder || "InvoicePro";
    var folders = DriveApp.getFoldersByName(folderName);
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    var pdfBytes = Utilities.base64Decode(data.pdfBase64);
    var pdfBlob = Utilities.newBlob(pdfBytes, "application/pdf", data.fileName);

    var existing = folder.getFilesByName(data.fileName);
    while (existing.hasNext()) { existing.next().setTrashed(true); }
    var file = folder.createFile(pdfBlob);

    var subFolders = folder.getFoldersByName("JSON-Backups");
    var jsonFolder = subFolders.hasNext() ? subFolders.next() : folder.createFolder("JSON-Backups");
    var jsonName = data.fileName.replace(/\.pdf$/i, ".json");
    var exJson = jsonFolder.getFilesByName(jsonName);
    while (exJson.hasNext()) { exJson.next().setTrashed(true); }
    jsonFolder.createFile(jsonName, JSON.stringify(data.invoiceJson, null, 2), MimeType.PLAIN_TEXT);

    var recipients = [];
    if (data.gmailUser) recipients.push(data.gmailUser);
    if (data.customerEmail && data.customerEmail.indexOf("@") > 0) recipients.push(data.customerEmail);
    if (recipients.length > 0) {
      GmailApp.sendEmail(
        recipients.join(","),
        "Invoice " + data.invoiceId + " from " + (data.companyName || "InvoicePro"),
        "Please find attached Tax Invoice " + data.invoiceId + " (" + data.grandTotal + ").\nSaved to Google Drive folder: " + folderName,
        { attachments: [pdfBlob], name: data.companyName || "InvoicePro ShivTrix" }
      );
    }

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      fileUrl: file.getUrl(),
      folder: folderName
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

function showAppsScriptModal(){
  const existing = document.getElementById('gasModal');
  if(existing)existing.remove();
  const div = document.createElement('div');
  div.id = 'gasModal';
  div.style.cssText = 'position:fixed;inset:0;background:rgba(7,26,59,.65);z-index:999;display:flex;align-items:center;justify-content:center;padding:16px';
  div.innerHTML = `<div class="card" style="max-width:680px;width:100%;max-height:90vh;overflow:auto">
    <div class="page-head"><h3>Google Drive ("InvoicePro") &amp; Gmail Sync Setup</h3><button type="button" class="d sm" onclick="document.getElementById('gasModal').remove()">✕</button></div>
    <p class="subtle">1. Open <b>script.google.com</b> (logged into your Gmail) and create a New Project.<br>
    2. Paste the script below, click <b>Deploy → New deployment → Web app</b> (Execute as: <b>Me</b>, Who has access: <b>Anyone</b>).<br>
    3. Copy the Web App URL and paste it in <b>Settings → Google Drive Web App URL</b> along with your Gmail ID &amp; 16-char Gmail App Password.</p>
    <textarea id="gasCodeBox" readonly style="height:230px;font-family:monospace;font-size:12px">${esc(APPS_SCRIPT_TEMPLATE)}</textarea>
    <div class="row"><button type="button" onclick="navigator.clipboard.writeText(document.getElementById('gasCodeBox').value);alert('Apps Script code copied!')">Copy Script Code</button><button type="button" class="s" onclick="document.getElementById('gasModal').remove()">Close</button></div>
  </div>`;
  document.body.appendChild(div);
}

async function syncInvoiceToCloud(inv, interactive=false){
  const cfg = (db.set && db.set.cloud) || {};
  const doc = typeof buildInvoicePdfDoc === 'function' ? buildInvoicePdfDoc(inv) : null;
  if(!doc){
    if(interactive)alert('PDF engine not ready.');
    return;
  }
  const fileName = (inv.id || 'Invoice').replace(/\//g,'-') + '.pdf';
  const pdfBase64 = doc.output('datauristring').split(',')[1];
  const grandTotal = inr(calc(inv).T.grand);

  if(!cfg.driveWebhook){
    if(interactive){
      await saveOrOpenPdfNative(doc, fileName, 'save');
      if(cfg.gmailUser || inv.cust.email){
        const to = encodeURIComponent(inv.cust.email || cfg.gmailUser || '');
        const cc = cfg.gmailUser && inv.cust.email ? '&cc=' + encodeURIComponent(cfg.gmailUser) : '';
        const subj = encodeURIComponent(`Tax Invoice ${inv.id} - ${db.company.name}`);
        const body = encodeURIComponent(`Hello ${inv.cust.name},

Please find attached Invoice ${inv.id} for ${grandTotal}.

Regards,
${db.company.name}`);
        window.open(`mailto:${to}?subject=${subj}${cc}&body=${body}`, '_blank');
      }else{
        alert('Saved PDF locally. Configure your Gmail ID, App Password & Google Drive Web App URL in Settings to auto-upload every bill to your "InvoicePro" Drive folder.');
      }
    }
    return;
  }

  try{
    const payload = {
      gmailUser: cfg.gmailUser || '',
      gmailAppPass: cfg.gmailAppPass || '',
      driveFolder: cfg.driveFolder || 'InvoicePro',
      fileName: fileName,
      invoiceId: inv.id,
      companyName: db.company.name || 'InvoicePro ShivTrix',
      customerEmail: inv.cust.email || '',
      grandTotal: grandTotal,
      pdfBase64: pdfBase64,
      invoiceJson: inv
    };
    const res = await fetch(cfg.driveWebhook, {
      method: 'POST',
      headers: {'Content-Type': 'text/plain;charset=utf-8'},
      body: JSON.stringify(payload)
    });
    const txt = await res.text();
    let json = {};
    try{ json = JSON.parse(txt); }catch(e){ json = {ok: res.ok}; }
    if(json.ok || res.ok){
      inv.cloudSynced = true;
      inv.log = inv.log || [];
      inv.log.push(new Date().toLocaleString() + ' synced to Drive/' + (cfg.driveFolder || 'InvoicePro') + ' & Gmail');
      save();
      if(typeof register === 'function' && view === 'Sales Register')register();
      if(interactive)alert(`Synced ${fileName} to Google Drive folder "${cfg.driveFolder || 'InvoicePro'}" and Gmail (${cfg.gmailUser || 'configured account'})!`);
    }else{
      throw new Error(json.error || 'Sync failed');
    }
  }catch(err){
    console.warn('Cloud sync error:', err);
    if(interactive)alert('Cloud sync could not reach Google Drive right now (offline or URL error). Bill is safely saved on device.');
  }
}
