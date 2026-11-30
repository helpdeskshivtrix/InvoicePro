/* Client Gmail Authorization Gate for InvoicePro ShivTrix
   Set AUTH_ENDPOINT to your Cloudflare Worker URL or Google Apps Script Web App URL. */
const AUTH_ENDPOINT = "https://YOUR-WORKER-OR-APPS-SCRIPT-URL";
const AUTH_KEY = "shivtrix-auth-v1";
window.__invoiceProUnlocked = false;

function isAuthConfigured() {
  return Boolean(AUTH_ENDPOINT && !AUTH_ENDPOINT.includes("YOUR-WORKER-OR-APPS-SCRIPT-URL"));
}

async function verifyEmailRemote(email, silent = false) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !clean.includes("@")) {
    if (!silent) alert("Please enter a valid Gmail address.");
    return false;
  }
  try {
    const res = await fetch(AUTH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ email: clean })
    });
    const data = await res.json();
    if (data && data.authorized) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ email: clean, authorized: true, ts: Date.now() }));
      window.__invoiceProUnlocked = true;
      if (!silent) location.reload();
      return true;
    } else {
      localStorage.removeItem(AUTH_KEY);
      window.__invoiceProUnlocked = false;
      if (silent) location.reload();
      else alert((data && data.message) || "This Gmail ID is not authorized.");
      return false;
    }
  } catch (e) {
    if (!silent) alert("Could not verify right now. Check your internet connection.");
    return false;
  }
}

function renderLockScreen() {
  const appEl = document.getElementById("app");
  if (!appEl) return;
  appEl.innerHTML = `
    <div id="wiz" class="card" style="max-width:420px;margin:10vh auto;text-align:center">
      <img src="assets/logo.png" alt="InvoicePro ShivTrix" style="width:68px;height:68px;object-fit:contain;margin-bottom:10px">
      <h2>License Activation</h2>
      <p class="subtle">Enter your authorized Gmail ID to unlock <b>InvoicePro ShivTrix</b>.</p>
      <input id="auth_email" type="email" placeholder="client@gmail.com" style="margin:12px 0">
      <button type="button" style="width:100%" onclick="verifyEmailRemote(document.getElementById('auth_email').value)">Verify &amp; Unlock</button>
    </div>`;
}

async function initInvoiceProWithAuth() {
  if (!isAuthConfigured()) {
    window.__invoiceProUnlocked = true;
    if (typeof draw === "function") draw();
    return;
  }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); } catch (e) {}
  if (saved && saved.email && saved.authorized) {
    window.__invoiceProUnlocked = true;
    if (typeof draw === "function") draw();
    if (navigator.onLine) verifyEmailRemote(saved.email, true);
    return;
  }
  renderLockScreen();
}
