const TEST_SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co";
// Only these HTTPS web origins can be persisted as callback destinations.
const TEST_ORIGINS = new Set(["https://rentulo.eu", "https://www.rentulo.eu"]);
// Capacitor 8 Android serves bundled assets from this local origin. CORS is
// transport policy, not authentication; the existing user-JWT checks still apply.
const ANDROID_ORIGIN = "https://localhost";
const DIDIT_SESSION_URL = "https://verification.didit.me/v3/session/";
const CONSENT_VERSION = "rentulo-biometric-v1-2026-12-02";
const LANGUAGES = new Set(["cs", "sk", "en", "de", "pl"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSessionToken(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 8192 &&
    !/\s/.test(value) && !value.includes("://");
}

function isVerificationLink(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.origin === "https://verify.didit.me" &&
      !url.username && !url.password && !url.hash &&
      /^\/(?:[a-z]{2}(?:-[a-zA-Z]{2})?\/)?session\/[^/]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

// A status response is derived solely from the server-owned evidence and profile.
// Never trust the return URL query parameters, nor expose the raw Didit decision.
function identityState(profile, evidence) {
  const payoutsReady = profile.stripe_connect_status === "ready";
  if (evidence?.result_reason === "event_conflict") return { status: "review", payoutsReady };
  if (profile.is_verified === true) {
    return { status: evidence?.provider_status === "Approved" && evidence.result_reason === "eligible" && evidence.verified_at ? "verified" : "review", payoutsReady };
  }
  if (profile.is_verified !== false) return { status: "review", payoutsReady };
  if (!evidence) return { status: "not_started", payoutsReady };
  if (evidence.provider_status === "In Review") return { status: "review", payoutsReady };
  if (["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(evidence.provider_status)) {
    return { status: "unfinished", payoutsReady };
  }
  if (evidence.provider_status === "Approved" && evidence.result_reason === "eligible") {
    return { status: "review", payoutsReady };
  }
  if (evidence.result_reason === "name_mismatch") return { status: "failed", payoutsReady, reason: "name_mismatch" };
  return { status: "failed", payoutsReady };
}

/**
 * Sandbox connection only. Register the trusted session before exposing its URL.
 * TEST UI only; live verification remains disabled until legal and consent review.
 * @param {{getEnv: (name: string) => string | undefined, request: typeof fetch}} deps
 */
export function createDiditSessionHandler({ getEnv, request }) {
  /** @param {Request} req */
  return async function handle(req) {
    const origin = req.headers.get("origin");
    const nativeAndroid = origin === ANDROID_ORIGIN;
    const allowedOrigin = nativeAndroid || TEST_ORIGINS.has(origin);
    // callback_origin is the actual hosted fallback destination, not the
    // request origin. Native SDK returns through its callback to the app.
    const callbackOrigin = nativeAndroid ? "https://rentulo.eu" : (origin || "https://rentulo.eu");
    const headers = {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
      "Vary": "Origin",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };
    if (origin && allowedOrigin) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    const fail = (status, error) => json({ error }, status);

    const supabaseUrl = (getEnv("SUPABASE_URL") || "").replace(/\/+$/, "");
    const apiKey = (getEnv("DIDIT_API_KEY") || "").trim();
    const workflowId = (getEnv("DIDIT_WORKFLOW_ID") || "").trim();
    const anonKey = (getEnv("SUPABASE_ANON_KEY") || "").trim();
    const serviceKey = (getEnv("SUPABASE_SERVICE_ROLE_KEY") || "").trim();

    // Both independent guards must pass, even if accidentally deployed elsewhere.
    if (supabaseUrl !== TEST_SUPABASE_URL) return fail(403, "TEST_ONLY");
    if (!apiKey.startsWith("sk_test_") || !UUID.test(workflowId) || !anonKey || !serviceKey) {
      return fail(503, "SANDBOX_CONFIGURATION_REQUIRED");
    }
    if (origin && !allowedOrigin) return fail(403, "ORIGIN_NOT_ALLOWED");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");

    const authorization = req.headers.get("authorization") || "";
    if (!/^Bearer\s+\S+$/i.test(authorization)) return fail(401, "UNAUTHORIZED");

    // The calling user's JWT is checked by Auth and reused under existing RLS.
    // No client-supplied user, workflow, URL or scenario.
    // Use the service role only for the actor-scoped evidence read and session registration.
    const userHeaders = { apikey: anonKey, Authorization: authorization, Accept: "application/json" };
    try {
      const rawBody = await req.text();
      if (rawBody.length > 4096) return fail(400, "INVALID_REQUEST");
      let body;
      try { body = rawBody ? JSON.parse(rawBody) : {}; } catch { return fail(400, "INVALID_REQUEST"); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400, "INVALID_REQUEST");
      const action = body.action ?? "start";
      if (!["status", "start", "manual", "withdraw"].includes(action)) return fail(400, "INVALID_REQUEST");
      const auth = await request(`${supabaseUrl}/auth/v1/user`, {
        headers: userHeaders, redirect: "error", signal: AbortSignal.timeout(10000),
      });
      if (!auth.ok) return fail(auth.status === 401 || auth.status === 403 ? 401 : 503, "AUTH_CHECK_FAILED");
      const actor = await auth.json();
      if (!actor || !UUID.test(actor.id || "") || actor.role !== "authenticated" ||
          actor.is_anonymous === true || !actor.email_confirmed_at) {
        return fail(401, "CONFIRMED_ACCOUNT_REQUIRED");
      }

      const profileUrl = new URL(`${supabaseUrl}/rest/v1/profiles`);
      profileUrl.searchParams.set("select", "id,account_status,is_verified,stripe_connect_status");
      profileUrl.searchParams.set("id", `eq.${actor.id}`);
      const profileResponse = await request(profileUrl, {
        headers: userHeaders, redirect: "error", signal: AbortSignal.timeout(10000),
      });
      if (!profileResponse.ok) return fail(503, "PROFILE_CHECK_FAILED");
      const profiles = await profileResponse.json();
      const profile = Array.isArray(profiles) && profiles.length === 1 ? profiles[0] : null;
      if (!profile || profile.id !== actor.id || profile.account_status !== "active") {
        return fail(403, "ACTIVE_ACCOUNT_REQUIRED");
      }
      if (action === "start" && profile.is_verified !== false) return fail(409, "VERIFICATION_NOT_REQUIRED");

      // The evidence table remains inaccessible to browser roles. The authenticated
      // actor is the only permitted filter; status never exposes session tokens or identity data.
      const evidenceUrl = new URL(`${supabaseUrl}/rest/v1/didit_verification_sessions`);
      evidenceUrl.searchParams.set("select", "session_id,provider_status,result_reason,verified_at");
      evidenceUrl.searchParams.set("user_id", `eq.${actor.id}`);
      const serviceHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: "application/json" };
      const rpc = (name, args) => request(`${supabaseUrl}/rest/v1/rpc/${name}`, {
        method: "POST", headers: { ...serviceHeaders, "Content-Type": "application/json" },
        redirect: "error", signal: AbortSignal.timeout(10000), body: JSON.stringify(args),
      });
      if (action === "manual" || action === "withdraw") {
        const result = await rpc("request_didit_test_privacy_action", { p_user_id: actor.id, p_action: action });
        if (!result.ok) return fail(503, "PRIVACY_REQUEST_FAILED");
        const outcome = await result.json();
        if (outcome === "account_unavailable" || outcome === "already_verified") return fail(409, "ACCOUNT_UNAVAILABLE");
        if (outcome !== (action === "manual" ? "manual_requested" : "withdrawn")) return fail(503, "PRIVACY_REQUEST_FAILED");
        return json({ result: outcome });
      }
      const evidenceResponse = await request(evidenceUrl, {
        headers: serviceHeaders, redirect: "error", signal: AbortSignal.timeout(10000),
      });
      if (!evidenceResponse.ok) return fail(503, "VERIFICATION_STATUS_UNAVAILABLE");
      const rows = await evidenceResponse.json();
      if (!Array.isArray(rows) || rows.length > 1 || (rows.length === 1 && (!rows[0] || typeof rows[0] !== "object"))) {
        return fail(503, "VERIFICATION_STATUS_UNAVAILABLE");
      }
      const state = identityState(profile, rows[0]);
      if (action === "status") {
        const response = await rpc("didit_test_privacy_status", { p_user_id: actor.id });
        if (!response.ok) return fail(503, "VERIFICATION_STATUS_UNAVAILABLE");
        const privacy = await response.json();
        const flags = ["consentActive", "cleanupPending", "currentConsent", "manualPending"];
        if (!privacy || flags.some(flag => typeof privacy[flag] !== "boolean")) return fail(503, "VERIFICATION_STATUS_UNAVAILABLE");
        return json({ ...state, ...Object.fromEntries(flags.map(flag => [flag, privacy[flag]])) });
      }
      if (state.status === "review") return fail(409, "VERIFICATION_IN_REVIEW");

      // Record the user's explicit choice BEFORE calling Didit. The SQL function
      // owns the timestamp and version and serializes attempts with withdrawal.
      // A retry/resume may use only an already recorded, still valid consent.
      const accepted = body.consentAccepted === true && body.consentVersion === CONSENT_VERSION && LANGUAGES.has(body.language);
      const consentResponse = await rpc("begin_didit_test_consent", {
        p_user_id: actor.id, p_workflow_id: workflowId, p_version: accepted ? CONSENT_VERSION : null,
        p_language: accepted ? body.language : null, p_origin: callbackOrigin, p_accepted: accepted,
      });
      if (!consentResponse.ok) return fail(503, "CONSENT_RECORD_FAILED");
      const consent = await consentResponse.json();
      if (["CONSENT_REQUIRED", "ERASURE_PENDING", "VERIFICATION_IN_REVIEW", "ACCOUNT_UNAVAILABLE"].includes(consent?.error)) return fail(409, consent.error);
      if (!consent || !UUID.test(consent.id || "") || consent.version !== CONSENT_VERSION ||
          !LANGUAGES.has(consent.language) || !TEST_ORIGINS.has(consent.origin) ||
          typeof consent.given_at !== "string" || !Number.isFinite(Date.parse(consent.given_at)) ||
          (consent.session_id != null && !UUID.test(consent.session_id))) return fail(503, "CONSENT_RECORD_FAILED");
      const consentTime = new Date(consent.given_at).toISOString();

      // Stable, pseudonymous TEST reference. Didit can reuse an unfinished session.
      // Do not send names, addresses, contact data or biometric data to this endpoint.
      const vendorData = `rentulo-test:${actor.id}`;
      const upstream = await request(DIDIT_SESSION_URL, {
        method: "POST",
        headers: { "x-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json", "Idempotency-Key": consent.id },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        // Use only an already allowlisted origin, so browser session storage survives
        // the round trip on either TEST hostname. Ignore caller-supplied callbacks.
        body: JSON.stringify({ workflow_id: workflowId, vendor_data: vendorData,
          callback: `${consent.origin}/nastaveni.html?didit=return`, language: consent.language,
          biometric_consent: { given_at: consentTime, text_version: `${CONSENT_VERSION}-${consent.language}` } }),
      });
      if (!upstream.ok) return fail(502, "DIDIT_SESSION_CREATE_FAILED");
      const session = await upstream.json();
      if (!session || !UUID.test(session.session_id || "") ||
          session.vendor_data !== vendorData || session.workflow_id !== workflowId ||
          (session.session_kind != null && session.session_kind !== "user") ||
          !["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(session.status) ||
          !isVerificationLink(session.url) || (nativeAndroid && !isSessionToken(session.session_token))) {
        return fail(502, "DIDIT_RESPONSE_INVALID");
      }
      // If the previous attempt is unfinished, never replace it with a new
      // session while a terminal/review webhook might still be on its way.
      // Persist only the binding, never the hosted URL/token or provider data.
      // Fail closed if the profile was deactivated or verified in the meantime.
      const registered = await request(`${supabaseUrl}/rest/v1/rpc/register_didit_test_session`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ p_user_id: actor.id, p_session_id: session.session_id, p_workflow_id: workflowId, p_consent_id: consent.id }),
      });
      if (!registered.ok) return fail(503, "SESSION_REGISTRATION_FAILED");
      const outcome = await registered.json();
      if (outcome === "review_pending") return fail(409, "VERIFICATION_IN_REVIEW");
      if (outcome === "account_unavailable") return fail(409, "ACCOUNT_UNAVAILABLE");
      if (outcome === "consent_required") return fail(409, "CONSENT_REQUIRED");
      if (outcome === "session_changed" || (state.status === "unfinished" && rows[0].session_id !== session.session_id)) return fail(409, "SESSION_STATE_CHANGED");
      if (outcome !== "registered" && outcome !== "existing") return fail(503, "SESSION_REGISTRATION_FAILED");
      // The hosted URL contains an access token. Return it only to its authenticated
      // caller. Never log it, the API key, the full response or identity data.
      // Preserve the existing web response exactly. Only the authenticated
      // Android start request receives the native SDK session credential.
      return json(nativeAndroid
        ? { session_id: session.session_id, session_token: session.session_token, status: session.status }
        : { session_id: session.session_id, url: session.url, status: session.status });
    } catch {
      return fail(503, "SESSION_SERVICE_UNAVAILABLE");
    }
  };
}
