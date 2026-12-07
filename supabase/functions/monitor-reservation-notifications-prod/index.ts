import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchOfficeEvents } from "../_shared/rentulo-office-dispatch.mjs";
import { dispatchManualReviewEmails } from "../_shared/didit-manual-review-email.mjs";

// RENTULO / BOD 11: independent notification monitoring for PROD ONLY.
// TEST monitor remains unchanged at monitor-reservation-notifications.
// Deploy to tfvgxrdjrpicgtvovehl only, with JWT verification disabled ONLY
// for this endpoint. An independent GitHub Actions job supplies a separate,
// high-entropy RENTULO_PROD_MONITOR_SECRET in x-rentulo-monitor-secret.
// This function never changes reservation/payment state or sends customer mail.
type RentuloDenoRuntime = {
  serve(handler: (request: Request) => Response | Promise<Response>): void;
  env: { get(name: string): string | undefined };
};
const runtime = (globalThis as typeof globalThis & { Deno: RentuloDenoRuntime }).Deno;

const PROD_SUPABASE_URL = "https://tfvgxrdjrpicgtvovehl.supabase.co";
const ALERT_TO = "support@rentulo.com";
const ALERT_FROM = "Rentulo Monitoring <support@rentulo.com>";
const DB_TIMEOUT_MS = 4000;
const RESEND_TIMEOUT_MS = 8000;
const MAX_BATCH = 5;
const MAX_CONCURRENCY = 3;

type Alert = {
  alert_key: string;
  claim_token: string;
  alert_generation: number;
  issue_kind: "dead" | "overdue" | "stuck" | "worker_stale";
  reservation_number: string | null;
  detail: string;
};

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function matchesSecret(supplied: string | null, configured: string): boolean {
  const a = new TextEncoder().encode(supplied || "");
  const b = new TextEncoder().encode(configured);
  let difference = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return difference === 0;
}

async function emailIdempotencyKey(alert: Alert): Promise<string> {
  // Separate namespace from the TEST alert transport.
  const value = new TextEncoder().encode(
    `rentulo-prod-monitor-support-v1:${alert.alert_key}:${alert.alert_generation}`,
  );
  const digest = await crypto.subtle.digest("SHA-256", value);
  return `rentulo-alert-${Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0")).join("")}`;
}

const issueNames: Record<Alert["issue_kind"], string> = {
  dead: "Neúspešne ukončená notifikácia – vyžaduje zásah",
  overdue: "Oneskorené spracovanie notifikácie",
  stuck: "Zaseknutá notifikácia",
  worker_stale: "Notifikačný worker / Cron prestal potvrdzovať úspešné behy",
};

async function sendAlert(
  alert: Alert,
  apiKey: string,
): Promise<{ sent: boolean; error?: string }> {
  const kind = issueNames[alert.issue_kind];
  if (!kind) return { sent: false, error: "Unknown monitor issue kind" };
  const reference = alert.reservation_number || "bez rezervácie";
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": await emailIdempotencyKey(alert),
      },
      body: JSON.stringify({
        from: ALERT_FROM,
        to: [ALERT_TO],
        reply_to: ALERT_TO,
        subject: `Rentulo PROD – alarm: ${kind}`,
        text: [
          "Automatický monitoring Rentulo PROD zaznamenal problém.",
          `Typ: ${kind}`,
          `Rezervácia: ${reference}`,
          `Podrobnosti: ${alert.detail}`,
          `Identifikátor incidentu: ${alert.alert_key} (výskyt ${alert.alert_generation})`,
          "",
          "Kontrola: Supabase PROD → reservation_notification_deliveries a reservation_notification_monitor_alerts.",
          "Upozornenie neznamená, že možno SMS znova odoslať. Nejasné SMS treba preveriť u poskytovateľa.",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
  } catch {
    return { sent: false, error: "Monitor email transport unavailable" };
  }
  const body = await response.json().catch(() => null);
  if (response.ok && typeof body?.id === "string" && body.id.length > 0) {
    return { sent: true };
  }
  return { sent: false, error: `Monitor email HTTP ${response.status}` };
}

// Preserve the concrete Supabase client type across the monitor helper boundary.
function createMonitorClient(url: string, serviceKey: string) {
  return createClient(url, serviceKey);
}

async function runSupportEmailMonitor(
  admin: ReturnType<typeof createMonitorClient>,
  resendKey: string,
): Promise<Response> {
  if (!resendKey) {
    return json({ error: "Monitoring email credentials are not configured" }, 503);
  }
  let claimed;
  try {
    claimed = await admin.rpc("claim_reservation_notification_monitor_alerts", {
      p_limit: MAX_BATCH,
    }).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  } catch {
    console.error("monitor-reservation-notifications-prod: alert claim failed");
    return json({ error: "Monitor database unavailable" }, 503);
  }
  if (claimed.error || !Array.isArray(claimed.data)) {
    console.error("monitor-reservation-notifications-prod: alert claim failed");
    return json({ error: "Monitor database unavailable" }, 503);
  }
  const pending = claimed.data as Alert[];
  let next = 0;
  const result = { ok: true, claimed: pending.length, sent: 0, retried: 0, ack_failures: 0 };

  async function processAlert(alert: Alert): Promise<void> {
    const delivery = await sendAlert(alert, resendKey);
    try {
      const ack = await admin.rpc("finish_reservation_notification_monitor_alert", {
        p_alert_key: alert.alert_key,
        p_claim_token: alert.claim_token,
        p_generation: alert.alert_generation,
        p_sent: delivery.sent,
        p_error: delivery.error || null,
      }).abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
      if (ack.error || ack.data !== true) {
        result.ack_failures++;
        console.error("monitor-reservation-notifications-prod: alert acknowledgement failed");
        return;
      }
    } catch {
      result.ack_failures++;
      console.error("monitor-reservation-notifications-prod: alert acknowledgement failed");
      return;
    }
    if (delivery.sent) result.sent++;
    else result.retried++;
  }

  async function drain(): Promise<void> {
    while (next < pending.length) await processAlert(pending[next++]);
  }
  await Promise.all(Array.from(
    { length: Math.min(MAX_CONCURRENCY, pending.length) }, () => drain()
  ));

  if (result.retried > 0 || result.ack_failures > 0) {
    return json({ ...result, ok: false }, 503);
  }
  return json(result);
}

runtime.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = (runtime.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  if (url !== PROD_SUPABASE_URL) return json({ error: "PROD environment only" }, 403);

  const configuredSecret = runtime.env.get("RENTULO_PROD_MONITOR_SECRET") || "";
  if (configuredSecret.length < 64 ||
    !matchesSecret(request.headers.get("x-rentulo-monitor-secret"), configuredSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }
  const serviceKey = runtime.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const resendKey = runtime.env.get("RESEND_API_KEY") || "";
  if (!serviceKey) {
    return json({ error: "Monitoring email credentials are not configured" }, 503);
  }

  const admin = createMonitorClient(url, serviceKey);
  // Email alerts and Office transport start independently. No early return from
  // the monitoring path can prevent Office from draining its outbox.
  const monitorTask = runSupportEmailMonitor(admin, resendKey);
  // Manual-review email has its own durable lease; never gate Office transport or
  // the existing operational alert monitor on its result.
  const manualTask = (async () => {
    try {
      const manual = await dispatchManualReviewEmails({
        admin, apiKey: resendKey, environment: "prod",
      });
      if (!manual.ok) console.error("Rentulo manual review email dispatch deferred");
    } catch {
      console.error("Rentulo manual review email dispatch unavailable");
    }
  })();
  const officeTask = (async () => {
    // Transport errors are never allowed to change support-email delivery status.
    if (runtime.env.get("RENTULO_OFFICE_EVENTS_ENABLED") === "true") {
      try {
        const office = await dispatchOfficeEvents({
          admin,
          config: {
            enabled: "true",
            url: runtime.env.get("RENTULO_OFFICE_EVENTS_URL") || "",
            secret: runtime.env.get("RENTULO_OFFICE_EVENTS_SECRET") || "",
            bypassSecret: runtime.env.get("RENTULO_OFFICE_VERCEL_BYPASS_SECRET") || "",
          },
        });
        if (!office.ok) console.error("Rentulo Office event dispatch deferred");
      } catch {
        console.error("Rentulo Office event dispatch unavailable");
      }
    }
  })();

  // Wait for all tasks so the Edge runtime cannot discard in-flight events.
  // The established monitoring response remains authoritative for the Cron.
  const [monitorOutcome] = await Promise.allSettled([monitorTask, officeTask]);
  await manualTask;
  if (monitorOutcome.status === "rejected") throw monitorOutcome.reason;
  return monitorOutcome.value;
});
