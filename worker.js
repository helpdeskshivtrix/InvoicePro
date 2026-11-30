const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

function parseAllowed(raw) {
  return String(raw || "")
    .replace(/^["']|["']$/g, "")
    .split(/[\s,;]+/)
    .map(e => e.replace(/^["']|["']$/g, "").trim().toLowerCase())
    .filter(Boolean);
}

async function handleAuth(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  const allowed = parseAllowed(env.ALLOWED_EMAILS);
  if (request.method === "GET") {
    return new Response(
      JSON.stringify({ ok: true, configured: allowed.length > 0, count: allowed.length }),
      { status: 200, headers: CORS_HEADERS }
    );
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: CORS_HEADERS
    });
  }
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const authorized = email.length > 3 && allowed.includes(email);
    return new Response(
      JSON.stringify({
        ok: true,
        authorized,
        configured: allowed.length > 0,
        message: authorized
          ? "Authorized"
          : allowed.length === 0
            ? "ALLOWED_EMAILS is empty on the live Worker. Save & Deploy variables in Cloudflare."
            : "Email not authorized. Contact ShivTrix."
      }),
      { status: authorized ? 200 : 403, headers: CORS_HEADERS }
    );
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: "Invalid request" }), {
      status: 400,
      headers: CORS_HEADERS
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/auth") {
      return handleAuth(request, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("InvoicePro ShivTrix Worker active", { status: 200 });
  }
};
