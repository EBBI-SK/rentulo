const PROD_URL = "https://tfvgxrdjrpicgtvovehl.supabase.co";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^[0-9a-f]{64}$/i;
const STATES = new Set(["Not Started", "In Progress", "Approved", "Declined", "In Review", "Expired", "Abandoned", "Kyc Expired", "Resubmitted", "Awaiting User"]);
const MAX_BYTES = 2 * 1024 * 1024;
const encoder = new TextEncoder();
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const uuid = value => typeof value === "string" && UUID.test(value);

// Didit V2 canonical JSON: recursive sorted keys, compact, Unicode preserved.
// String construction preserves lexical ordering even for integer-looking keys.
// The documented raw-body HMAC is also accepted (never X-Signature-Simple).
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

async function verify(key, value, signature) {
  if (typeof signature !== "string" || !HEX.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g), part => parseInt(part, 16));
  return crypto.subtle.verify("HMAC", key, bytes, value);
}

async function boundedBody(req) {
  if (Number(req.headers.get("content-length")) > MAX_BYTES) throw new RangeError("body size");
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) { await reader.cancel(); throw new RangeError("body size"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

function approvedReports(value) {
  return Array.isArray(value) && value.length > 0 && value.every(report => object(report) && report.status === "Approved");
}

function adultAt(report, epoch) {
  const age = report.age;
  const dob = report.date_of_birth;
  if (age != null && (!Number.isInteger(age) || age < 18 || age > 125)) return false;
  if (dob == null || dob === "") return Number.isInteger(age) && age >= 18 && age <= 125;
  if (typeof dob !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return false;
  const birth = new Date(`${dob}T00:00:00Z`);
  if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== dob) return false;
  const today = new Date(epoch * 1000);
  let years = today.getUTCFullYear() - birth.getUTCFullYear();
  if (today.getUTCMonth() < birth.getUTCMonth() || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())) years--;
  return years >= 18 && years <= 125;
}

// Never persist the name or date of birth. Pass the approved document name
// transiently to the transaction, which compares the current profile under lock.
export function assessApproval(event) {
  if (event.status !== "Approved") return { reason: "not_approved", name: null };
  const d = event.decision;
  if (!object(d) || d.session_id !== event.session_id || d.status !== "Approved" ||
      (d.session_kind != null && d.session_kind !== "user") ||
      (d.environment != null && d.environment !== "live") || d.sandbox_scenario != null ||
      (d.vendor_data != null && d.vendor_data !== event.vendor_data) ||
      (d.workflow_id != null && d.workflow_id !== event.workflow_id)) {
    return { reason: "missing_decision", name: null };
  }
  if (!approvedReports(d.id_verifications) || d.id_verifications.length !== 1 ||
      !approvedReports(d.liveness_checks) || !approvedReports(d.face_matches) || !approvedReports(d.ip_analyses)) {
    return { reason: "checks_incomplete", name: null };
  }
  const doc = d.id_verifications[0];
  if (!adultAt(doc, event.created_at)) return { reason: "adult_not_confirmed", name: null };
  const fullName = typeof doc.full_name === "string" ? doc.full_name.trim() : "";
  const firstLast = typeof doc.first_name === "string" && typeof doc.last_name === "string" && doc.first_name.trim() && doc.last_name.trim()
    ? `${doc.first_name.trim()} ${doc.last_name.trim()}` : "";
  const name = fullName || firstLast;
  if (!name || name.length > 120 || /[\u0000-\u001f\u007f]/u.test(name)) return { reason: "name_missing", name: null };
  return { reason: "eligible", name };
}

/** @param {{getEnv: (name:string)=>string|undefined, request:typeof fetch, now?:()=>number}} deps */
export function createDiditWebhookHandler({ getEnv, request, now = Date.now }) {
  /** @param {Request} req */
  return async function handle(req) {
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    const fail = (status, error) => json({ error }, status);
    const url = (getEnv("SUPABASE_URL") || "").replace(/\/+$/, "");
    const secret = (getEnv("DIDIT_WEBHOOK_SECRET") || "").trim();
    const key = (getEnv("DIDIT_API_KEY") || "").trim();
    const workflowId = (getEnv("DIDIT_WORKFLOW_ID") || "").trim();
    const service = (getEnv("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    if (url !== PROD_URL) return fail(403, "PROD_ONLY");
    if (!secret || !key.startsWith("sk_live_") || !uuid(workflowId) || !service) return fail(503, "LIVE_CONFIGURATION_REQUIRED");
    if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED");
    const timestamp = req.headers.get("x-timestamp") || "";
    if (!/^\d{10}$/.test(timestamp) || Math.abs(Math.floor(now() / 1000) - Number(timestamp)) > 300) return fail(401, "INVALID_TIMESTAMP");
    let raw, event;
    try {
      raw = await boundedBody(req);
      event = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      if (!object(event)) return fail(400, "INVALID_EVENT");
    } catch (error) { return fail(error instanceof RangeError ? 413 : 400, "INVALID_BODY"); }
    try {
      const hmac = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
      const v2 = await verify(hmac, encoder.encode(canonicalJson(event)), req.headers.get("x-signature-v2"));
      if (!v2 && !await verify(hmac, raw, req.headers.get("x-signature"))) return fail(401, "INVALID_SIGNATURE");
      // The dispatch timestamp must be inside the signed body too.
      if (event.timestamp !== Number(timestamp)) return fail(401, "INVALID_TIMESTAMP");
      // Console-generated diagnostic events never write to accounts, including in LIVE.
      if (req.headers.get("x-didit-test-webhook") === "true") return json({ ok: true, result: "test_event_ignored" });
      if (event.environment !== "live" || event.sandbox_scenario != null) return fail(403, "LIVE_ONLY");
      if (getEnv("DIDIT_LIVE_ENABLED") !== "true") return fail(503, "LIVE_NOT_ENABLED");
      if (!["status.updated", "data.updated"].includes(event.webhook_type) || event.session_kind === "business" || event.business_session_id) return json({ ok: true, result: "event_ignored" });
      if (event.session_kind != null && event.session_kind !== "user") return fail(400, "INVALID_EVENT");
      if (event.workflow_id != null && event.workflow_id !== workflowId) return json({ ok: true, result: "workflow_ignored" });
      if (!uuid(event.event_id) || !uuid(event.session_id) || !STATES.has(event.status) ||
          !Number.isSafeInteger(event.created_at) || event.created_at <= 0 || event.created_at > event.timestamp + 300) return fail(400, "INVALID_EVENT");
      const vendor = typeof event.vendor_data === "string" ? event.vendor_data : "";
      const prefix = "rentulo-live:";
      if (!vendor.startsWith(prefix) || !uuid(vendor.slice(prefix.length))) return json({ ok: true, result: "unlinked_event_ignored" });
      // An omitted workflow ID is resolved from the server configuration; the
      // transaction still requires an exact match against the registered session.
      const binding = { p_user_id: vendor.slice(prefix.length), p_session_id: event.session_id, p_workflow_id: workflowId,
        p_event_id: event.event_id, p_event_created_at: event.created_at };
      const save = async (status, assessment, token) => {
        const applied = await request(`${url}/rest/v1/rpc/apply_didit_live_result`, {
          method: "POST",
          headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", Accept: "application/json" },
          redirect: "error",
          signal: AbortSignal.timeout(3000),
          body: JSON.stringify({ ...binding, p_provider_status: status,
            p_reason: assessment.reason, p_verified_name: assessment.name,
            ...(token ? { p_reconcile_token: token } : {}) }),
        });
        if (!applied.ok) throw new Error("RESULT_SAVE_FAILED");
        return applied.json();
      };
      let result = await save(event.status, assessApproval({ ...event, workflow_id: workflowId }));
      // created_at can remain unchanged across different decisions. The database
      // fails closed and issues a single-use token before an authoritative read.
      // Do not infer the order from the delivery/retry timestamp either.
      if (typeof result === "string" && result.startsWith("reconcile:")) {
        const token = result.slice("reconcile:".length);
        if (!uuid(token)) return fail(503, "RESULT_SAVE_FAILED");
        const response = await request(`https://verification.didit.me/v3/session/${event.session_id}/decision/`, {
          method: "GET", headers: { "x-api-key": key, Accept: "application/json", "Cache-Control": "no-cache, no-store" },
          redirect: "error", signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) return fail(503, "DECISION_FETCH_FAILED");
        const decision = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBody(response)));
        // The LIVE API key is scoped to the application. Also check every
        // binding explicitly; the documented response may omit environment.
        if (!object(decision) || decision.session_id !== event.session_id ||
            decision.workflow_id !== workflowId || decision.vendor_data !== vendor || decision.session_kind !== "user" ||
            (decision.environment != null && decision.environment !== "live") || decision.sandbox_scenario != null) return fail(503, "DECISION_BINDING_INVALID");
        // The endpoint examples also use uppercase session statuses. Accept only
        // the documented enum or its uppercase equivalent, not arbitrary values.
        const currentStatus = [...STATES].find(state => decision.status === state || decision.status === state.toUpperCase());
        if (!currentStatus) return fail(503, "DECISION_STATUS_INVALID");
        const current = assessApproval({ ...event, workflow_id: workflowId, status: currentStatus,
          decision: { ...decision, status: currentStatus } });
        result = await save(currentStatus, current, token);
        // A newer attempt won the compare-and-swap. Never apply this older
        // snapshot; ask Didit to retry if the new attempt has not yet finished.
        if (result === "superseded") return fail(503, "RECONCILIATION_SUPERSEDED");
        if (!["reconciled", "unlinked", "account_unavailable"].includes(result)) return fail(503, "RESULT_SAVE_FAILED");
      } else if (!["applied", "duplicate", "unlinked", "account_unavailable"].includes(result)) {
        // Including the old database's conflict/stale responses: do not claim
        // success if the follow-up SQL has not been installed.
        return fail(503, "RESULT_SAVE_FAILED");
      }
      return json({ ok: true, result });
    } catch (error) { return fail(503, error instanceof Error && error.message === "RESULT_SAVE_FAILED" ? "RESULT_SAVE_FAILED" : "WEBHOOK_SERVICE_UNAVAILABLE"); }
  };
}
