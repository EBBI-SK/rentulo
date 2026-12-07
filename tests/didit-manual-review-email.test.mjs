import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dispatchManualReviewEmails, manualReviewEmail } from '../supabase/functions/_shared/didit-manual-review-email.mjs';

const EVENT = 'didit:manual:12345678-1234-4234-8234-123456789abc:requested';
const CLAIM = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const ROW = { event_id: EVENT, claim_token: CLAIM, email: 'private@example.invalid', full_name: 'PRIVATE' };
const KEY = 'mock-api-key';
const expectedKey = environment => 'rentulo-manual-' + createHash('sha256').update(`rentulo-manual-review:${environment}:${EVENT}`).digest('hex');
function fixture(rows = [ROW], options = {}) {
  const calls = [];
  const admin = { rpc(name, args) {
    calls.push({ name, args });
    return { async abortSignal() {
      if (name === 'claim_didit_manual_review_emails') {
        return options.claimError ? { error: { message: 'private database error' } } : { data: rows };
      }
      assert.equal(name, 'finish_didit_manual_review_email');
      return { data: !options.ackFailure };
    } };
  } };
  return { admin, calls };
}
const accepted = () => Response.json({ id: 'mock-mail' }, { status: 200 });

test('manual review email contains no request UUID, customer data, or sensitive link', () => {
  for (const environment of ['test', 'prod']) {
    const body = manualReviewEmail(EVENT, environment);
    assert.deepEqual(body.to, ['policy@rentulo.com']);
    assert.equal(body.from, 'Rentulo GDPR <policy@rentulo.com>');
    assert.equal(body.reply_to, 'policy@rentulo.com');
    assert.ok(!JSON.stringify(body).includes('support@rentulo.com'));
    assert.ok(!('cc' in body) && !('bcc' in body));
    assert.equal(body.subject.startsWith('[TEST]'), environment === 'test');
    assert.ok(!JSON.stringify(body).includes(EVENT));
    assert.ok(!JSON.stringify(body).includes('12345678-'));
    assert.equal(body.text.includes('rentulo-office.vercel.app'), environment === 'prod');
  }
  for (const bad of ['some-user@example.invalid', 'didit:manual:bad:requested', EVENT + ':duplicate']) {
    assert.throws(() => manualReviewEmail(bad, 'prod'));
  }
  assert.throws(() => manualReviewEmail(EVENT, 'preview'));
});

test('email worker confirms only provider acceptance and acknowledges its own lease', async () => {
  const f = fixture();
  let request;
  const result = await dispatchManualReviewEmails({ admin: f.admin, apiKey: KEY, environment: 'test',
    fetchImpl: async (url, opts) => { request = { url, ...opts }; return accepted(); } });
  assert.deepEqual(result, { ok: true, claimed: 1, sent: 1, retry: 0, ack_failed: 0 });
  assert.equal(request.url, 'https://api.resend.com/emails');
  assert.equal(request.redirect, 'error');
  const payload = JSON.parse(request.body);
  assert.deepEqual(payload.to, ['policy@rentulo.com']);
  assert.equal(payload.reply_to, 'policy@rentulo.com');
  assert.ok(!('cc' in payload) && !('bcc' in payload));
  assert.equal(request.headers['Idempotency-Key'], expectedKey('test'));
  assert.ok(!request.body.includes('private@example.invalid'));
  assert.ok(!request.body.includes('PRIVATE'));
  assert.ok(!request.body.includes(CLAIM));
  assert.deepEqual(f.calls, [
    { name: 'claim_didit_manual_review_emails', args: { p_limit: 4 } },
    { name: 'finish_didit_manual_review_email', args: {
      p_event_id: EVENT, p_claim_token: CLAIM, p_sent: true, p_error: null
    } }
  ]);
});

test('retry uses the same idempotency key and records only generic transport error', async () => {
  const keys = [];
  for (let i = 0; i < 2; i++) {
    const f = fixture();
    const result = await dispatchManualReviewEmails({ admin: f.admin, apiKey: KEY, environment: 'prod',
      fetchImpl: async (url, opts) => {
        keys.push(opts.headers['Idempotency-Key']);
        return new Response('private response', { status: 503 });
      } });
    assert.equal(result.retry, 1);
    assert.equal(result.ok, false);
    assert.equal(f.calls[1].args.p_sent, false);
    assert.equal(f.calls[1].args.p_error, 'EMAIL_HTTP_503');
  }
  assert.deepEqual(keys, [expectedKey('prod'), expectedKey('prod')]);
});

test('timeout or an incomplete successful HTTP response never marks the email sent', async () => {
  for (const fetchImpl of [async () => { throw Error('private data'); }, async () => Response.json({})]) {
    const f = fixture();
    const r = await dispatchManualReviewEmails({ admin: f.admin, apiKey: KEY, environment: 'test', fetchImpl });
    assert.equal(r.retry, 1);
    assert.equal(f.calls[1].args.p_sent, false);
    assert.ok(!f.calls[1].args.p_error.includes('private'));
  }
});

test('lost acknowledgement is reported rather than treating an uncommitted send as complete', async () => {
  const f = fixture([ROW], { ackFailure: true });
  const r = await dispatchManualReviewEmails({ admin: f.admin, apiKey: KEY, environment: 'test', fetchImpl: async () => accepted() });
  assert.equal(r.ack_failed, 1);
  assert.equal(r.sent, 0);
  assert.equal(r.ok, false);
});

test('no queued rows, missing configuration or a failed claim do not send mail', async () => {
  const fetchImpl = async () => assert.fail('Unexpected email');
  const empty = fixture([]);
  const a = await dispatchManualReviewEmails({ admin: empty.admin, apiKey: KEY, environment: 'test', fetchImpl });
  assert.deepEqual(a, { ok: true, claimed: 0, sent: 0, retry: 0, ack_failed: 0 });
  const missing = fixture();
  const b = await dispatchManualReviewEmails({ admin: missing.admin, apiKey: '', environment: 'test', fetchImpl });
  assert.equal(b.error, 'EMAIL_CONFIGURATION_MISSING');
  assert.equal(missing.calls.length, 0);
  const bad = fixture([ROW], { claimError: true });
  const c = await dispatchManualReviewEmails({ admin: bad.admin, apiKey: KEY, environment: 'test', fetchImpl });
  assert.equal(c.error, 'EMAIL_OUTBOX_UNAVAILABLE');
  assert.equal(bad.calls.length, 1);
});

test('malformed event ID cannot be sent by the mail worker', async () => {
  const f = fixture([{ ...ROW, event_id: 'private@example.invalid' }]);
  const r = await dispatchManualReviewEmails({ admin: f.admin, apiKey: KEY, environment: 'prod', fetchImpl: async () => assert.fail('Malformed payload') });
  assert.equal(r.retry, 1);
  assert.equal(f.calls[1].args.p_sent, false);
});

test('TEST monitor retains environment/secret guards and waits for both independent tasks', () => {
  const source = readFileSync(new URL('../supabase/functions/monitor-reservation-notifications/index.ts', import.meta.url), 'utf8');
  assert.ok(source.includes('https://vspposovhdgvbeukoivh.supabase.co'));
  assert.ok(source.indexOf('if (url !== TEST_SUPABASE_URL)') < source.indexOf('const manualTask ='));
  assert.ok(source.indexOf('matchesSecret(request.headers.get(') < source.indexOf('const manualTask ='));
  assert.ok(source.includes('environment: "test"'));
  assert.ok(source.indexOf('const manualTask =') < source.indexOf('admin.rpc("claim_reservation_notification_monitor_alerts"'));
  assert.match(source, /finally\s*\{\s*await manualTask;/);
  assert.ok(!source.includes('RENTULO_OFFICE_EVENTS_SECRET'));
});

test('SQL uses the existing GDPR request, deterministic event and a separate service-only email lease', () => {
  const sql = readFileSync(new URL('../docs/sql/20261207_didit_manual_review_notifications_TEST.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes('https://vspposovhdgvbeukoivh.supabase.co'));
  assert.ok(sql.includes("new.decision_reason is distinct from 'didit_manual_review_requested'"));
  assert.ok(sql.includes("'didit:manual:' || new.id::text"));
  assert.ok(sql.includes("v_key || ':requested'"));
  assert.ok(sql.includes('new.received_at'));
  assert.ok(sql.includes('on conflict (event_id) do nothing'));
  assert.ok(sql.includes('after insert on public.gdpr_subject_requests'));
  assert.ok(sql.includes('enable row level security'));
  assert.ok(sql.includes('from public, anon, authenticated, service_role'));
  assert.ok(sql.includes('for update skip locked'));
  assert.ok(sql.includes('q.email_claim_token=p_claim_token'));
  assert.ok(!/security definer/i.test(sql));
  assert.ok(!/cron\.schedule|net\.http/i.test(sql));
  assert.ok(!/new\.subject_user_id|new\.email|new\.name/i.test(sql));
});
