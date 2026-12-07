/**
 * Server-side error reporting.
 *
 * - Always writes one structured JSON line to stderr (picked up by Vercel logs / log drains).
 * - If SENTRY_DSN is set, also sends the event to Sentry via the envelope HTTP API
 *   (no SDK dependency).
 */

interface ReportContext {
  source: string;
  [key: string]: unknown;
}

function parseDsn(dsn: string): { endpoint: string; publicKey: string } | null {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\/+/, "");
    if (!url.username || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey: url.username,
    };
  } catch {
    return null;
  }
}

function toErrorInfo(err: unknown): { type: string; message: string; stack?: string } {
  if (err instanceof Error) return { type: err.name, message: err.message, stack: err.stack };
  return { type: "NonError", message: typeof err === "string" ? err : JSON.stringify(err) };
}

async function sendToSentry(info: ReturnType<typeof toErrorInfo>, ctx: ReportContext) {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  const parsed = parseDsn(dsn);
  if (!parsed) return;

  const eventId = crypto.randomUUID().replace(/-/g, "");
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "node",
    level: "error",
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "production",
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    tags: { source: ctx.source },
    exception: { values: [{ type: info.type, value: info.message }] },
    extra: { ...ctx, stack: info.stack },
  };
  const body = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(event),
  ].join("\n");

  await fetch(parsed.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=capasolve/0.1`,
    },
    body,
  });
}

export function reportServerError(err: unknown, ctx: ReportContext): void {
  const info = toErrorInfo(err);
  console.error(
    JSON.stringify({
      level: "error",
      time: new Date().toISOString(),
      ...ctx,
      error: info,
    }),
  );
  sendToSentry(info, ctx).catch(() => {
    // never let telemetry failures affect the request
  });
}
