// Server-only manual identity review notification. No documents, customer contacts or profile data.
// Independent from Office HTTP delivery; uses the same durable event record and a separate email lease.
const REQUEST_EVENT = /^didit:manual:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:requested$/;
const SUPPORT = 'support@rentulo.com';
const FROM = 'Rentulo Monitoring <support@rentulo.com>';
const MAX_BATCH = 4;

async function rpc(admin, name, args) {
  const query = admin.rpc(name, args);
  const result = typeof query.abortSignal === 'function'
    ? await query.abortSignal(AbortSignal.timeout(4500)) : await query;
  if (result?.error) throw new Error('Manual review RPC unavailable');
  return result?.data;
}

export function manualReviewEmail(eventId, environment) {
  if (!REQUEST_EVENT.test(eventId) || !['test', 'prod'].includes(environment)) {
    throw new Error('Invalid manual review event');
  }
  const test = environment === 'test';
  return {
    from: FROM,
    to: [SUPPORT],
    reply_to: SUPPORT,
    subject: test ? '[TEST] Rentulo - žiadosť o ručné overenie totožnosti' : 'Rentulo - žiadosť o ručné overenie totožnosti',
    text: test
      ? 'Testovacia žiadosť o ručné overenie totožnosti. Skontrolujte GDPR register Rentulo TEST. Nevybavujte ju v produkcii.'
      : 'Bola prijatá nová žiadosť o ručné overenie totožnosti. Otvorte Rentulo Office: https://rentulo-office.vercel.app. Doklady ani selfie neposielajte e-mailom.',
  };
}

async function emailIdempotencyKey(eventId, environment) {
  const bytes = new TextEncoder().encode(`rentulo-manual-review:${environment}:${eventId}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return 'rentulo-manual-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export async function dispatchManualReviewEmails({ admin, apiKey, environment, fetchImpl = fetch }) {
  if (!['test', 'prod'].includes(environment) || typeof apiKey !== 'string' || !apiKey) {
    return { ok: false, error: 'EMAIL_CONFIGURATION_MISSING' };
  }
  let rows;
  try {
    rows = await rpc(admin, 'claim_didit_manual_review_emails', { p_limit: MAX_BATCH });
    if (!Array.isArray(rows)) throw new Error('Invalid claim');
  } catch { return { ok: false, error: 'EMAIL_OUTBOX_UNAVAILABLE' }; }
  const result = { ok: true, claimed: rows.length, sent: 0, retry: 0, ack_failed: 0 };
  let cursor = 0;
  async function deliver(row) {
    let sent = false;
    let error = 'EMAIL_TRANSPORT_ERROR';
    try {
      const body = manualReviewEmail(row.event_id, environment);
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': await emailIdempotencyKey(row.event_id, environment),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
      const data = await response.json().catch(() => null);
      sent = response.ok && typeof data?.id === 'string' && data.id.length > 0;
      error = sent ? null : `EMAIL_HTTP_${response.status}`;
    } catch { /* Retry without retaining provider response or secrets. */ }
    try {
      const ack = await rpc(admin, 'finish_didit_manual_review_email', {
        p_event_id: row.event_id,
        p_claim_token: row.claim_token,
        p_sent: sent,
        p_error: error,
      });
      if (ack !== true) throw new Error('Unconfirmed acknowledgement');
    } catch { result.ack_failed++; return; }
    result[sent ? 'sent' : 'retry']++;
  }
  async function drain() {
    while (cursor < rows.length) await deliver(rows[cursor++]);
  }
  await Promise.all(Array.from({ length: Math.min(2, rows.length) }, () => drain()));
  result.ok = result.retry === 0 && result.ack_failed === 0;
  return result;
}
