import { getAssetFromKV } from "@cloudflare/kv-asset-handler";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

async function handleAuth(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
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
    const allowed = String(env.ALLOWED_EMAILS || "")
      .split(",")
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);

    const authorized = email.length > 3 && allowed.includes(email);
    return new Response(
      JSON.stringify({
        ok: true,
        authorized,
        message: authorized ? "Authorized" : "Email not authorized. Contact ShivTrix."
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
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/auth") {
      return handleAuth(request, env);
    }
    try {
      return await getAssetFromKV(
        { request, waitUntil: p => ctx.waitUntil(p) },
        {
          mapRequestToAsset: req => {
            const u = new URL(req.url);
            if (!u.pathname.includes(".")) {
              u.pathname = "/index.html";
            }
            return new Request(u.toString(), req);
          }
        }
      );
    } catch (e) {
      return new Response("InvoicePro ShivTrix — Not Found", { status: 404 });
    }
  }
};
