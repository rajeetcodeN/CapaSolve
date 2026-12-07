import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { handleApiRouteRequest } from "./api/router";
import { reportServerError } from "./lib/monitoring.server";
import { checkRateLimit } from "./lib/rate-limit.server";
import { sql } from "./lib/neon";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

const MAX_API_BODY_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_CLIENT_ERROR_BYTES = 16 * 1024; // 16 KB

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// ---------------------------------------------------------------------------------------------
// Security headers
// ---------------------------------------------------------------------------------------------

const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  // Enforced: directives that cannot break the app.
  "Content-Security-Policy":
    "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  // Full policy in report-only mode until verified in production (then promote to enforced).
  "Content-Security-Policy-Report-Only": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

// ---------------------------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------------------------

function isAllowedOrigin(origin: string, requestUrl: URL): boolean {
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (o.host === requestUrl.host) return true; // same origin

  const allowList = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ""))
    .filter((s) => s && s !== "*");
  if (allowList.includes(o.origin.toLowerCase())) return true;

  if (
    process.env.NODE_ENV !== "production" &&
    (o.hostname === "localhost" || o.hostname === "127.0.0.1")
  ) {
    return true;
  }
  return false;
}

/**
 * CORS headers. Only allow-listed origins are reflected. Credentials are only allowed for the
 * auth proxy (cookie sessions); the API-key REST API never needs browser credentials.
 */
function getCorsHeaders(
  request: Request,
  url: URL,
  options: { credentials: boolean },
): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
  const origin = request.headers.get("origin");
  if (origin && isAllowedOrigin(origin, url)) {
    headers["Access-Control-Allow-Origin"] = origin;
    if (options.credentials) headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
}

// ---------------------------------------------------------------------------------------------
// Neon Auth proxy (first-party cookies for /api/auth/*)
// ---------------------------------------------------------------------------------------------

const DISALLOWED_PROXY_HEADERS = new Set([
  "host",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "x-forwarded-for",
  "x-real-ip",
  "x-vercel-id",
  "x-vercel-cache",
  "connection",
  "keep-alive",
  "content-length",
]);

async function handleNeonAuthProxy(request: Request, url: URL): Promise<Response> {
  const targetBase = process.env.NEON_AUTH_BASE_URL;
  if (!targetBase) {
    reportServerError(new Error("NEON_AUTH_BASE_URL is not configured"), { source: "auth-proxy" });
    return json({ error: "Authentication service is not configured." }, 503);
  }

  // Cross-site requests from non-allow-listed origins are rejected outright (CSRF defence).
  const requestOrigin = request.headers.get("origin");
  if (requestOrigin && !isAllowedOrigin(requestOrigin, url)) {
    return json({ error: "Origin not allowed." }, 403);
  }

  const subPath = url.pathname.replace(/^\/api\/auth/, "");
  const targetUrl = `${targetBase.replace(/\/+$/, "")}${subPath}${url.search}`;

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!DISALLOWED_PROXY_HEADERS.has(key.toLowerCase())) forwardHeaders.set(key, value);
  });
  forwardHeaders.set("origin", requestOrigin || url.origin);

  const reqInit: RequestInit = {
    method: request.method,
    headers: forwardHeaders,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    reqInit.body = await request.arrayBuffer();
  }

  try {
    const upstreamRes = await fetch(targetUrl, reqInit);

    const responseHeaders = new Headers();
    upstreamRes.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === "set-cookie" || lower.startsWith("access-control-")) return;
      if (lower === "content-encoding" || lower === "content-length") return;
      responseHeaders.set(key, value);
    });

    const setCookies =
      typeof upstreamRes.headers.getSetCookie === "function"
        ? upstreamRes.headers.getSetCookie()
        : upstreamRes.headers.get("set-cookie")
          ? [upstreamRes.headers.get("set-cookie") as string]
          : [];
    for (const cookie of setCookies) {
      // Re-scope cookies to this (first-party) host. "Partitioned" is dropped as well: these are
      // first-party cookies, and partitioning can hide the OAuth challenge cookie from the
      // callback request in some browsers.
      responseHeaders.append(
        "set-cookie",
        cookie.replace(/;\s*Domain=[^;]+/gi, "").replace(/;\s*Partitioned/gi, ""),
      );
    }

    for (const [k, v] of Object.entries(getCorsHeaders(request, url, { credentials: true }))) {
      responseHeaders.set(k, v);
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    reportServerError(err, { source: "auth-proxy", path: subPath });
    return json({ error: "Authentication service is temporarily unavailable." }, 502);
  }
}

// ---------------------------------------------------------------------------------------------
// Health check & browser error intake
// ---------------------------------------------------------------------------------------------

async function handleHealth(): Promise<Response> {
  let db = "ok";
  try {
    await sql`SELECT 1;`;
  } catch {
    db = "error";
  }
  const ok = db === "ok";
  return json(
    { status: ok ? "ok" : "degraded", db, time: new Date().toISOString() },
    ok ? 200 : 503,
  );
}

function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function handleClientError(request: Request, url: URL): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && !isAllowedOrigin(origin, url)) return json({ ok: false }, 403);

  const rl = await checkRateLimit(`client-errors:${clientIp(request)}`, 30, 60);
  if (!rl.allowed) return json({ ok: false }, 429);

  const text = await request.text();
  if (text.length > MAX_CLIENT_ERROR_BYTES) return json({ ok: false }, 413);

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ ok: false }, 400);
  }
  const err = (payload.error as { name?: string; message?: string; stack?: string }) || {};
  const e = new Error(String(err.message || payload.message || "Browser error").slice(0, 1000));
  e.name = String(err.name || "BrowserError").slice(0, 100);
  e.stack = err.stack ? String(err.stack).slice(0, 4000) : undefined;
  reportServerError(e, {
    source: "browser",
    message: String(payload.message || "").slice(0, 500),
    page: String(request.headers.get("referer") || "").slice(0, 500),
  });
  return json({ ok: true }, 202);
}

// ---------------------------------------------------------------------------------------------
// h3 error normalisation
// ---------------------------------------------------------------------------------------------

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  reportServerError(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`), {
    source: "ssr",
  });
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

// ---------------------------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------------------------

async function route(request: Request, env: unknown, ctx: unknown): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path.startsWith("/api/") && request.method === "OPTIONS") {
    const credentials = path.startsWith("/api/auth");
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(request, url, { credentials }),
    });
  }

  if (path.startsWith("/api/auth")) {
    return handleNeonAuthProxy(request, url);
  }

  if (path === "/api/health" && request.method === "GET") {
    return handleHealth();
  }

  if (path === "/api/client-errors" && request.method === "POST") {
    return handleClientError(request, url);
  }

  if (path.startsWith("/api/v1/")) {
    const method = request.method.toUpperCase();
    const corsHeaders = getCorsHeaders(request, url, { credentials: false });

    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > MAX_API_BODY_BYTES) {
      return json({ success: false, error: { code: "PAYLOAD_TOO_LARGE" } }, 413, corsHeaders);
    }

    const headers: Record<string, string> = {};
    request.headers.forEach((val, key) => {
      headers[key.toLowerCase()] = val;
    });
    const queryParams: Record<string, string> = {};
    url.searchParams.forEach((val, key) => {
      queryParams[key] = val;
    });

    let body: unknown = null;
    if (method !== "GET" && method !== "HEAD") {
      const text = await request.text();
      if (text.length > MAX_API_BODY_BYTES) {
        return json({ success: false, error: { code: "PAYLOAD_TOO_LARGE" } }, 413, corsHeaders);
      }
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          return json(
            {
              success: false,
              error: { code: "INVALID_JSON", message: "Body must be valid JSON." },
            },
            400,
            corsHeaders,
          );
        }
      }
    }

    const result = await handleApiRouteRequest({ headers, method, path, body, queryParams });
    return json(result.body, result.status, { ...corsHeaders, ...(result.headers || {}) });
  }

  const handler = await getServerEntry();
  const response = await handler.fetch(request, env, ctx);
  return normalizeCatastrophicSsrResponse(response);
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      return withSecurityHeaders(await route(request, env, ctx));
    } catch (error) {
      reportServerError(error, { source: "server-entry", path: new URL(request.url).pathname });
      return withSecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
