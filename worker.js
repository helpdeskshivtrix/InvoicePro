/**
 * InvoicePro ShivTrix - Cloudflare Worker + D1 Multi-Tenant SaaS Backend
 * - Super Admin Console API (Create/Edit Client Accounts, Reset Passwords, Set 7-Day Free Trial or Paid License, Suspend/Activate)
 * - PBKDF2-SHA256 (100,000 iterations) salted password hashing via Web Crypto API
 * - Automatic 7-Day Free Trial expiry enforcement -> locks into Paid Upgrade screen when expired
 * - Cloud D1 storage sync per client account (customers, products, invoices, company profile)
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json;charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS
    }
  });
}

function normUser(u) {
  return String(u || "").trim().toLowerCase().replace(/[^a-z0-9@._-]/g, "");
}

function bufToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pw)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return `pbkdf2$100000$${bufToHex(salt)}$${bufToHex(bits)}`;
}

async function verifyPassword(pw, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iters = Number(parts[1]);
  const salt = hexToBuf(parts[2]);
  const expected = parts[3];
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pw)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iters, hash: "SHA-256" }, key, 256);
  const actual = bufToHex(bits);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function timingSafeEqual(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

async function ensureTables(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS clients (
      client_id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      business_name TEXT NOT NULL,
      owner_name TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      plan_type TEXT DEFAULT 'TRIAL',
      trial_days INTEGER DEFAULT 7,
      created_epoch_ms INTEGER NOT NULL,
      expires_epoch_ms INTEGER NOT NULL,
      status TEXT DEFAULT 'ACTIVE',
      app_data_json TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      client_id TEXT NOT NULL,
      username TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    )`)
  ]);
}

async function createSession(db, role, clientId, username) {
  const token = bufToHex(crypto.getRandomValues(new Uint8Array(24)));
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(Date.now()).run();
  await db.prepare("INSERT INTO sessions (token, role, client_id, username, expires_at) VALUES (?, ?, ?, ?, ?)")
    .bind(token, role, clientId, username, expiresAt).run();
  return token;
}

async function requireSession(db, token, expectedRole) {
  const clean = String(token || "").trim();
  if (!clean) throw new Error("Session expired or missing. Please sign in again.");
  const row = await db.prepare("SELECT * FROM sessions WHERE token = ?").bind(clean).first();
  if (!row || Number(row.expires_at) < Date.now()) {
    if (row) await db.prepare("DELETE FROM sessions WHERE token = ?").bind(clean).run();
    throw new Error("Session expired. Please sign in again.");
  }
  if (expectedRole && row.role !== expectedRole) {
    throw new Error("Unauthorized access.");
  }
  return row;
}

function buildLicenseState(client, nowMs) {
  const plan = String(client.plan_type || "TRIAL").toUpperCase();
  const expiresMs = Number(client.expires_epoch_ms) || 0;
  const remainingMs = expiresMs - nowMs;
  const daysLeft = Math.max(0, Math.ceil(remainingMs / 86400000));
  const isSuspended = String(client.status || "ACTIVE").toUpperCase() === "SUSPENDED";
  const isExpired = plan !== "PAID_LIFETIME" && remainingMs <= 0;

  return {
    client_id: client.client_id,
    username: client.username,
    business_name: client.business_name,
    owner_name: client.owner_name || "",
    email: client.email || "",
    phone: client.phone || "",
    plan_type: plan,
    status: client.status,
    created_epoch_ms: Number(client.created_epoch_ms) || nowMs,
    expires_epoch_ms: expiresMs,
    days_left: plan === "PAID_LIFETIME" ? 9999 : daysLeft,
    is_expired: isExpired,
    is_suspended: isSuspended,
    active: !isSuspended && !isExpired
  };
}

async function handleApi(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const db = env.DB;
  if (!db) {
    return jsonRes({ ok: false, error: "Cloudflare D1 binding 'DB' is missing in wrangler.toml." }, 500);
  }
  await ensureTables(db);

  const nowMs = Date.now();
  if (request.method === "GET") {
    return jsonRes({
      ok: true,
      service: "InvoicePro ShivTrix Cloudflare Edge Auth & D1 API",
      timestamp: nowMs
    });
  }

  if (request.method !== "POST") {
    return jsonRes({ ok: false, error: "Method not allowed" }, 405);
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2000000) return jsonRes({ ok: false, error: "Payload too large" }, 413);
    body = JSON.parse(raw);
  } catch (_) {
    return jsonRes({ ok: false, error: "Invalid JSON request" }, 400);
  }

  const action = String(body.action || "client_login").trim();

  try {
    // 1. SUPER ADMIN LOGIN
    if (action === "super_login") {
      const secret = String(env.SUPER_ADMIN_SECRET || "").trim();
      if (!secret || secret.length < 8) {
        return jsonRes({ ok: false, error: "SUPER_ADMIN_SECRET is not configured in Cloudflare Worker Secrets." }, 500);
      }
      if (!timingSafeEqual(body.super_secret, secret)) {
        return jsonRes({ ok: false, error: "Invalid Super Admin Secret Key." }, 401);
      }
      const token = await createSession(db, "SUPER", "MASTER", "SUPERADMIN");
      return jsonRes({ ok: true, auth_token: token });
    }

    // 2. SUPER ADMIN: LIST ALL CLIENTS
    if (action === "super_list_clients") {
      await requireSession(db, body.auth_token, "SUPER");
      const res = await db.prepare(
        "SELECT client_id, username, business_name, owner_name, email, phone, plan_type, trial_days, created_epoch_ms, expires_epoch_ms, status FROM clients ORDER BY created_epoch_ms DESC"
      ).all();
      const clients = (res.results || []).map((c) => buildLicenseState(c, nowMs));
      return jsonRes({ ok: true, clients });
    }

    // 3. SUPER ADMIN: CREATE OR UPDATE CLIENT ACCOUNT (7-DAY FREE TRIAL OR PAID)
    if (action === "super_upsert_client") {
      await requireSession(db, body.auth_token, "SUPER");
      const username = normUser(body.username);
      const password = String(body.password || "");
      const businessName = String(body.business_name || "").trim();
      const ownerName = String(body.owner_name || "").trim();
      const email = String(body.email || (username.includes("@") ? username : "")).trim();
      const phone = String(body.phone || "").trim();
      const planType = String(body.plan_type || "TRIAL").toUpperCase(); // TRIAL | PAID | PAID_LIFETIME
      const days = Math.max(1, Number(body.days) || (planType === "TRIAL" ? 7 : 365));

      if (!username || username.length < 3) {
        return jsonRes({ ok: false, error: "Username (or email) must be at least 3 characters." }, 400);
      }
      if (!businessName) {
        return jsonRes({ ok: false, error: "Client Business Name is required (shown in Dashboard)." }, 400);
      }

      const existing = await db.prepare("SELECT * FROM clients WHERE username = ?").bind(username).first();
      if (!existing && password.length < 6) {
        return jsonRes({ ok: false, error: "Password must be at least 6 characters for a new client." }, 400);
      }
      if (password && password.length < 6) {
        return jsonRes({ ok: false, error: "New password must be at least 6 characters." }, 400);
      }

      const pwHash = password ? await hashPassword(password) : existing.password_hash;
      const expiresMs = planType === "PAID_LIFETIME"
        ? nowMs + 36500 * 86400000
        : nowMs + days * 86400000;

      if (existing) {
        await db.prepare(`
          UPDATE clients
          SET password_hash = ?, business_name = ?, owner_name = ?, email = ?, phone = ?, plan_type = ?, trial_days = ?, expires_epoch_ms = ?, status = 'ACTIVE'
          WHERE client_id = ?
        `).bind(pwHash, businessName, ownerName, email, phone, planType, days, expiresMs, existing.client_id).run();

        const updated = await db.prepare("SELECT * FROM clients WHERE client_id = ?").bind(existing.client_id).first();
        return jsonRes({ ok: true, message: `Updated client ${businessName} (${username})`, client: buildLicenseState(updated, nowMs) });
      } else {
        const clientId = "CL-" + nowMs + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
        await db.prepare(`
          INSERT INTO clients (client_id, username, password_hash, business_name, owner_name, email, phone, plan_type, trial_days, created_epoch_ms, expires_epoch_ms, status, app_data_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', '')
        `).bind(clientId, username, pwHash, businessName, ownerName, email, phone, planType, days, nowMs, expiresMs).run();

        const created = await db.prepare("SELECT * FROM clients WHERE client_id = ?").bind(clientId).first();
        return jsonRes({ ok: true, message: `Created ${businessName} (${planType === "TRIAL" ? days + "-Day Free Trial" : "Paid Plan"})`, client: buildLicenseState(created, nowMs) });
      }
    }

    // 4. SUPER ADMIN: SUSPEND / ACTIVATE / DELETE CLIENT
    if (action === "super_toggle_client") {
      await requireSession(db, body.auth_token, "SUPER");
      const cid = String(body.client_id || "").trim();
      const nextStatus = body.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE";
      await db.prepare("UPDATE clients SET status = ? WHERE client_id = ?").bind(nextStatus, cid).run();
      return jsonRes({ ok: true });
    }

    if (action === "super_delete_client") {
      await requireSession(db, body.auth_token, "SUPER");
      const cid = String(body.client_id || "").trim();
      await db.prepare("DELETE FROM sessions WHERE client_id = ?").bind(cid).run();
      await db.prepare("DELETE FROM clients WHERE client_id = ?").bind(cid).run();
      return jsonRes({ ok: true });
    }

    // 5. CLIENT LOGIN (Username + Password)
    if (action === "client_login") {
      const username = normUser(body.username || body.email);
      const password = String(body.password || "");
      if (!username || !password) {
        return jsonRes({ ok: false, error: "Enter your Username and Password." }, 400);
      }

      const client = await db.prepare("SELECT * FROM clients WHERE username = ?").bind(username).first();
      if (!client) {
        return jsonRes({ ok: false, error: "Invalid Username or Password." }, 401);
      }

      const valid = await verifyPassword(password, client.password_hash);
      if (!valid) {
        return jsonRes({ ok: false, error: "Invalid Username or Password." }, 401);
      }

      const lic = buildLicenseState(client, nowMs);
      if (lic.is_suspended) {
        return jsonRes({ ok: false, suspended: true, license: lic, error: "Your account has been suspended. Contact ShivTrix Enterprises." }, 403);
      }
      if (lic.is_expired) {
        return jsonRes({
          ok: false,
          expired: true,
          license: lic,
          error: "Your 7-day free trial has ended. Upgrade to the Paid Version to continue using InvoicePro."
        }, 402);
      }

      const token = await createSession(db, "CLIENT", client.client_id, client.username);
      return jsonRes({
        ok: true,
        authorized: true,
        auth_token: token,
        license: lic,
        app_data_json: client.app_data_json || ""
      });
    }

    // 6. CLIENT SESSION CHECK & CLOUD D1 DATA FETCH
    if (action === "client_verify") {
      const sess = await requireSession(db, body.auth_token, "CLIENT");
      const client = await db.prepare("SELECT * FROM clients WHERE client_id = ?").bind(sess.client_id).first();
      if (!client) {
        return jsonRes({ ok: false, error: "Client account not found." }, 404);
      }
      const lic = buildLicenseState(client, nowMs);
      if (lic.is_suspended || lic.is_expired) {
        return jsonRes({
          ok: false,
          authorized: false,
          expired: lic.is_expired,
          suspended: lic.is_suspended,
          license: lic,
          error: lic.is_suspended ? "Account suspended." : "Your 7-day free trial has ended. Please upgrade to the Paid Version."
        }, 402);
      }
      return jsonRes({
        ok: true,
        authorized: true,
        license: lic,
        app_data_json: client.app_data_json || ""
      });
    }

    // 7. CLIENT SAVE CLOUD DATA TO D1
    if (action === "client_sync_save") {
      const sess = await requireSession(db, body.auth_token, "CLIENT");
      const client = await db.prepare("SELECT * FROM clients WHERE client_id = ?").bind(sess.client_id).first();
      if (!client) return jsonRes({ ok: false, error: "Client account not found." }, 404);
      const lic = buildLicenseState(client, nowMs);
      if (!lic.active) {
        return jsonRes({ ok: false, expired: lic.is_expired, license: lic, error: "Trial expired. Upgrade to Paid Version to sync." }, 402);
      }
      const rawJson = String(body.app_data_json || "");
      if (rawJson.length > 1800000) {
        return jsonRes({ ok: false, error: "Backup size exceeds 1.8MB limit." }, 413);
      }
      await db.prepare("UPDATE clients SET app_data_json = ? WHERE client_id = ?").bind(rawJson, client.client_id).run();
      return jsonRes({ ok: true, synced_at: nowMs, license: lic });
    }

    // 8. LOGOUT
    if (action === "logout") {
      if (body.auth_token) {
        await db.prepare("DELETE FROM sessions WHERE token = ?").bind(String(body.auth_token)).run();
      }
      return jsonRes({ ok: true });
    }

    return jsonRes({ ok: false, error: `Unknown action: ${action}` }, 400);
  } catch (err) {
    return jsonRes({ ok: false, error: err.message || "Server error" }, 401);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/auth" || url.pathname === "/api") {
      return handleApi(request, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("InvoicePro ShivTrix Worker active", { status: 200 });
  }
};
