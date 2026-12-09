// Garmin onboarding foundation. The callback must fail closed until production
// configuration, single-use state, and the provider's token exchange are ready.
export const GARMIN_CALLBACK_PATH = "/api/integrations/garmin/callback";

export function garminPendingCallback(request, path) {
  if (path !== GARMIN_CALLBACK_PATH) return null;
  const isGet = request.method === "GET";
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  };
  if (!isGet) headers.Allow = "GET";
  // Deliberately never inspect, reflect, log, or forward callback parameters.
  return Response.json({ error: isGet ? "garmin_not_enabled" : "method_not_allowed" }, {
    status: isGet ? 503 : 405,
    headers,
  });
}
