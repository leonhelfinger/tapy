// Cloudflare Pages Function: /api/health
// Status-unabhängiger Edge-Health-Check ohne Node.js-Globals

export async function onRequestGet(): Promise<Response> {
  const startedAt = performance.now();
  const timestamp = new Date().toISOString();

  const payload = {
    status: "healthy",
    app: "tapy",
    version: "1.0.0",
    edge: "cloudflare-pages",
    timestamp,
    latencyMs: Math.round(performance.now() - startedAt),
    services: {
      storage: "local-first",
      engine: "ready",
      sync: "operational",
    },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
