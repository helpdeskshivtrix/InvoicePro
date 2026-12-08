const AUTH_ENDPOINT = (
  typeof location !== "undefined" && location.protocol && location.protocol.startsWith("http")
    ? location.origin
    : "https://invoicepro.helpdesk-shivtrix-co-in.workers.dev"
) + "/api/auth";

const AUTH_KEY = "shivtrix-invoicepro-session-v2";
window.__invoiceProUnlocked = false;
window.__invoiceProLicense = null;

function isAuthConfigured() {
  return Boolean(AUTH_ENDPOINT && AUTH_ENDPOINT.startsWith("http"));
}

function getSavedAuth() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
  } catch (e) {
    return null;
  }
}

function applyClientBrandingFromLicense(lic) {
  if (!lic || !lic.business_name) return;
  window.__invoiceProLicense = lic;
  if (typeof db === "object" && db !== null) {
    if (!db.company) {
      db.company = {
        name: lic.business_name,
        owner: lic.owner_name || "",
        email: lic.email || "",
        mob: lic.phone || "",
        state: "West Bengal",
        stateCode: "19",
        country: "India",
        terms: (db.set && db.set.terms) || "Payment due within 15 days."
      };
      if (typeof save === "function") save();
    } else if (!db.company.name || db.company.name === "ShivTrix Enterprises" || db.company.name === "Citrix" || db.company.name === "My Business") {
      db.company.name = lic.business_name;
      if (lic.owner_name && !db.company.owner) db.company.owner = lic.owner_name;
      if (lic.email && !db.company.email) db.company.email = lic.email;
      if (lic.phone && !db.company.mob) db.company.mob = lic.phone;
      if (typeof save === "function") save();
    }
  }
}

function restoreCloudAppData(appDataJson) {
  if (!appDataJson || typeof appDataJson !== "string") return;
  try {
    const parsed = JSON.parse(appDataJson);
    if (parsed && typeof parsed === "object" && typeof db === "object") {
      const localEmpty = (!db.invoices || db.invoices.length === 0) && (!db.customers || db.customers.length === 0);
      if (localEmpty) {
        Object.assign(db, parsed);
        if (typeof save === "function") save();
      }
    }
  } catch (_) {}
}

async function syncClientDbToCloudflare(silent = true) {
  const saved = getSavedAuth();
  if (!saved || !saved.auth_token || !navigator.onLine || typeof db === "undefined") return false;
  try {
    const res = await fetch(AUTH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "client_sync_save",
        auth_token: saved.auth_token,
        app_data_json: JSON.stringify(db)
      })
    });
    const data = await res.json();
    if (data && data.expired) {
      renderTrialExpiredScreen(data.license || saved.license);
      return false;
    }
    if (!silent && data.ok) alert("All invoices, customers & products backed up to Cloudflare D1!");
    return Boolean(data && data.ok);
  } catch (_) {
    if (!silent) alert("Cloudflare sync failed (check internet connection).");
    return false;
  }
}

async function loginClientWithPassword(username, password) {
  const cleanUser = String(username || "").trim().toLowerCase();
  const cleanPass = String(password || "");
  if (!cleanUser || !cleanPass) {
    alert("Please enter both your Username and Password.");
    return false;
  }
  const btn = document.getElementById("auth_submit_btn");
  if (btn) { btn.disabled = true; btn.textContent = "Verifying with Cloudflare..."; }

  try {
    const res = await fetch(AUTH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "client_login",
        username: cleanUser,
        password: cleanPass
      })
    });
    const data = await res.json();
    if (data && data.ok && data.authorized) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({
        auth_token: data.auth_token,
        username: cleanUser,
        authorized: true,
        license: data.license,
        ts: Date.now()
      }));
      window.__invoiceProUnlocked = true;
      restoreCloudAppData(data.app_data_json);
      applyClientBrandingFromLicense(data.license);
      if (typeof draw === "function") draw();
      return true;
    } else if (data && data.expired) {
      localStorage.removeItem(AUTH_KEY);
      window.__invoiceProUnlocked = false;
      renderTrialExpiredScreen(data.license);
      return false;
    } else {
      localStorage.removeItem(AUTH_KEY);
      window.__invoiceProUnlocked = false;
      alert((data && data.error) || "Invalid username or password.");
      return false;
    }
  } catch (e) {
    alert("Could not connect to Cloudflare authentication server. Check your internet connection.");
    return false;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Sign In & Unlock App"; }
  }
}

async function verifySessionRemote(saved) {
  try {
    const res = await fetch(AUTH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "client_verify",
        auth_token: saved.auth_token
      })
    });
    const data = await res.json();
    if (data && data.ok && data.authorized) {
      saved.license = data.license;
      saved.ts = Date.now();
      localStorage.setItem(AUTH_KEY, JSON.stringify(saved));
      window.__invoiceProUnlocked = true;
      restoreCloudAppData(data.app_data_json);
      applyClientBrandingFromLicense(data.license);
      if (typeof draw === "function") draw();
      return true;
    } else if (data && data.expired) {
      localStorage.removeItem(AUTH_KEY);
      window.__invoiceProUnlocked = false;
      renderTrialExpiredScreen(data.license);
      return false;
    } else {
      localStorage.removeItem(AUTH_KEY);
      window.__invoiceProUnlocked = false;
      renderLockScreen((data && data.error) || "Session expired. Please sign in again.");
      return false;
    }
  } catch (_) {
    // Allow brief offline grace if session not past local expiry
    if (saved.license && saved.license.expires_epoch_ms && Date.now() > Number(saved.license.expires_epoch_ms)) {
      renderTrialExpiredScreen(saved.license);
      return false;
    }
    return true;
  }
}

function logoutClientAccount() {
  const saved = getSavedAuth();
  if (saved && saved.auth_token) {
    fetch(AUTH_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout", auth_token: saved.auth_token })
    }).catch(() => {});
  }
  localStorage.removeItem(AUTH_KEY);
  window.__invoiceProUnlocked = false;
  window.__invoiceProLicense = null;
  renderLockScreen();
}

function renderLockScreen(infoMsg = "") {
  const appEl = document.getElementById("app");
  if (!appEl) return;
  appEl.innerHTML = `
    <div id="wiz" class="card" style="max-width:430px;margin:9vh auto;text-align:center;padding:24px 22px">
      <img src="assets/logo.png" alt="InvoicePro" style="width:68px;height:68px;object-fit:contain;margin-bottom:10px">
      <h2 style="margin-bottom:4px">Client Sign-In</h2>
      <p class="subtle">Enter your <b>Username</b> and <b>Password</b> provided by ShivTrix Enterprises (Includes 7-Day Free Trial).</p>
      ${infoMsg ? `<div class="notice" style="margin:10px 0;background:#fff1f2;border-color:#fecdd3;color:#be123c">${esc(infoMsg)}</div>` : ""}
      <div style="text-align:left;margin-top:12px">
        <label for="auth_user">Username</label>
        <input id="auth_user" type="text" placeholder="Enter your username" autocomplete="username" style="margin-bottom:10px">
        <label for="auth_pass">Password</label>
        <input id="auth_pass" type="password" placeholder="Enter your password" autocomplete="current-password" style="margin-bottom:14px" onkeydown="if(event.key==='Enter')loginClientWithPassword(document.getElementById('auth_user').value,document.getElementById('auth_pass').value)">
      </div>
      <button id="auth_submit_btn" type="button" style="width:100%" onclick="loginClientWithPassword(document.getElementById('auth_user').value, document.getElementById('auth_pass').value)">Sign In &amp; Unlock App</button>
      <div style="margin-top:12px;font-size:11.5px;color:var(--mut)">
        Need a 7-Day Free Trial or Paid License? Contact ShivTrix Enterprises.<br>
        <a href="superadmin.html" style="color:#1268ed;text-decoration:none;font-weight:600">Super Admin Portal &rarr;</a>
      </div>
    </div>`;
}

function renderTrialExpiredScreen(lic) {
  const appEl = document.getElementById("app");
  if (!appEl) return;
  const biz = (lic && lic.business_name) || "Your Business";
  const usr = (lic && lic.username) || "";
  appEl.innerHTML = `
    <div id="wiz" class="card" style="max-width:460px;margin:9vh auto;text-align:center;padding:26px 22px;border-color:#fecdd3">
      <img src="assets/logo.png" alt="InvoicePro" style="width:64px;height:64px;object-fit:contain;margin-bottom:10px">
      <span class="tag unpaid" style="margin-bottom:8px;display:inline-block">7-DAY FREE TRIAL ENDED</span>
      <h2 style="margin:6px 0">Upgrade to Paid Version</h2>
      <p class="subtle">Hello <b>${esc(biz)}</b> ${usr ? `(${esc(usr)})` : ""}, your 7-day free trial period has expired.</p>
      <div class="notice" style="margin:14px 0;text-align:left">
        <b>Your invoices, customers &amp; products are safely preserved.</b><br>
        Contact <b>ShivTrix Enterprises</b> (WhatsApp: <b>+91 8424008055</b>) to activate your Paid License and resume billing immediately.
      </div>
      <div class="row" style="justify-content:center">
        <a href="https://wa.me/918424008055?text=${encodeURIComponent("Hello ShivTrix, please upgrade my InvoicePro account (" + usr + " - " + biz + ") to the Paid Version.")}" target="_blank" rel="noopener" style="text-decoration:none">
          <button type="button">Upgrade via WhatsApp</button>
        </a>
        <button type="button" class="s" onclick="logoutClientAccount()">Back to Sign-In</button>
      </div>
    </div>`;
}

async function initInvoiceProWithAuth() {
  if (!isAuthConfigured()) {
    window.__invoiceProUnlocked = true;
    if (typeof draw === "function") draw();
    return;
  }
  const saved = getSavedAuth();
  if (saved && saved.auth_token && saved.authorized) {
    if (saved.license && saved.license.expires_epoch_ms && saved.license.plan_type !== "PAID_LIFETIME" && Date.now() > Number(saved.license.expires_epoch_ms)) {
      localStorage.removeItem(AUTH_KEY);
      renderTrialExpiredScreen(saved.license);
      return;
    }
    window.__invoiceProUnlocked = true;
    applyClientBrandingFromLicense(saved.license);
    if (typeof draw === "function") draw();
    if (navigator.onLine) verifySessionRemote(saved);
    return;
  }
  renderLockScreen();
}
