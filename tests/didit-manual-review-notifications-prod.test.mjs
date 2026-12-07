import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, createHmac, webcrypto } from 'node:crypto';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { dispatchOfficeEvents } from '../supabase/functions/_shared/rentulo-office-dispatch.mjs';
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

const PROD_URL = 'https://tfvgxrdjrpicgtvovehl.supabase.co';
const MONITOR_SECRET = 'm'.repeat(80);
const OFFICE_SECRET = 's'.repeat(80);
const OFFICE_URL = 'https://office.example.invalid/api/integrations/rentulo/events';
const OFFICE_TOKEN = 'o'.repeat(36);
const OFFICE_LEASE = '11111111-2222-4333-8444-555555555555';
const OFFICE_ROW = {
  event_id: EVENT, issue_key: EVENT.replace(/:requested$/, ''),
  event_type: 'identity_manual_review_requested', state: 'open', severity: 'normal',
  occurred_at: '2026-12-05T12:53:25.620767+00:00', reservation_number: null,
  diagnostic_code: 'DIDIT_MANUAL_REVIEW_REQUESTED', claim_token: OFFICE_LEASE,
  email: 'private@example.invalid', full_name: 'PRIVATE',
};
const monitorSource = readFileSync(new URL('../supabase/functions/monitor-reservation-notifications-prod/index.ts', import.meta.url), 'utf8');
const monitorJS = stripTypeScriptTypes(monitorSource.replace(/^import .*;\s*$/gm, ''));
async function invokeMonitor({ url = PROD_URL, secret = MONITOR_SECRET, method = 'POST',
  officeEnabled = 'true', apiKey = KEY, officeStatus = 201, emailStatus = 200,
  monitorError = false, manualClaimError = false, rows = [ROW], officeRows = [OFFICE_ROW] } = {}) {
  const calls = [], requests = [], logs = [];
  let handler;
  const env = { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: 'test-service',
    RENTULO_PROD_MONITOR_SECRET: MONITOR_SECRET, RESEND_API_KEY: apiKey,
    RENTULO_OFFICE_EVENTS_ENABLED: officeEnabled, RENTULO_OFFICE_EVENTS_URL: OFFICE_URL,
    RENTULO_OFFICE_EVENTS_SECRET: OFFICE_SECRET, RENTULO_OFFICE_VERCEL_BYPASS_SECRET: OFFICE_TOKEN };
  const admin = { rpc(name, args) {
    calls.push({ name, args });
    return { async abortSignal() {
      if (name === 'claim_reservation_notification_monitor_alerts') return monitorError ? { error: true } : { data: [] };
      if (name === 'claim_didit_manual_review_emails') return manualClaimError ? { error: true } : { data: rows };
      if (name === 'claim_rentulo_office_event_deliveries') return { data: officeRows };
      if (['finish_rentulo_office_event_delivery', 'finish_didit_manual_review_email'].includes(name)) return { data: true };
      assert.fail('Unexpected RPC: ' + name);
    } };
  } };
  const fetchImpl = async (endpoint, opts) => {
    requests.push({ endpoint, opts });
    if (endpoint === OFFICE_URL) return Response.json({ accepted: officeStatus < 300 }, { status: officeStatus });
    if (endpoint === 'https://api.resend.com/emails') return Response.json({ id: 'mock-mail' }, { status: emailStatus });
    assert.fail('Unexpected outbound request: ' + endpoint);
  };
  const context = vm.createContext({
    Deno: { serve(fn) { handler = fn; }, env: { get: key => env[key] } },
    createClient: () => admin, crypto: webcrypto, Response, AbortSignal, TextEncoder,
    fetch: fetchImpl, console: { error: (...args) => logs.push(args.join(' ')) },
    dispatchManualReviewEmails: args => dispatchManualReviewEmails({ ...args, fetchImpl }),
    dispatchOfficeEvents: args => dispatchOfficeEvents({ ...args, fetchImpl }),
  });
  vm.runInContext(monitorJS, context, { timeout: 1000 });
  const response = await handler(new Request('https://monitor.example.invalid', {
    method, headers: { 'x-rentulo-monitor-secret': secret },
  }));
  return { status: response.status, calls, requests, logs, body: await response.json() };
}
const ack = (result, name) => result.calls.find(x => x.name === name)?.args;
const officeAck = result => ack(result, 'finish_rentulo_office_event_delivery');
const emailAck = result => ack(result, 'finish_didit_manual_review_email');

test('PROD monitor sends the same manual request independently to Office and policy', async () => {
  const r = await invokeMonitor();
  assert.equal(r.status, 200);
  assert.equal(r.requests.length, 2);
  assert.equal(officeAck(r).p_outcome, 'sent');
  assert.equal(officeAck(r).p_claim_token, OFFICE_LEASE);
  assert.equal(emailAck(r).p_sent, true);
  assert.equal(emailAck(r).p_claim_token, CLAIM);
  const { opts } = r.requests.find(x => x.endpoint === OFFICE_URL);
  const payload = JSON.parse(opts.body);
  assert.deepEqual(Object.keys(payload).sort(), ['event_id','issue_key','event_type','state','severity','occurred_at','reservation_number','diagnostic_code'].sort());
  assert.equal(payload.event_id, EVENT);
  assert.equal(payload.issue_key, OFFICE_ROW.issue_key);
  assert.equal(payload.event_type, 'identity_manual_review_requested');
  assert.equal(payload.occurred_at, '2026-12-05T12:53:25.620Z');
  assert.equal(payload.reservation_number, null);
  assert.equal(payload.diagnostic_code, 'DIDIT_MANUAL_REVIEW_REQUESTED');
  assert.equal(opts.headers['x-rentulo-environment'], 'prod');
  assert.equal(opts.headers['x-rentulo-signature'], 'sha256=' + createHmac('sha256', OFFICE_SECRET)
    .update(opts.headers['x-rentulo-timestamp']+'\nprod\n'+opts.body).digest('hex'));
  const mail = r.requests.find(x => x.endpoint === 'https://api.resend.com/emails').opts;
  assert.equal(mail.headers['Idempotency-Key'], expectedKey('prod'));
  const mailPayload = JSON.parse(mail.body);
  assert.deepEqual(mailPayload.to, ['policy@rentulo.com']);
  assert.equal(mailPayload.from, 'Rentulo GDPR <policy@rentulo.com>');
  assert.equal(mailPayload.reply_to, 'policy@rentulo.com');
  assert.ok(!mail.body.includes('support@rentulo.com'));
  assert.ok(mailPayload.text.includes('https://rentulo-office.vercel.app'));
  assert.ok(!mail.body.includes(EVENT));
  assert.ok(!opts.body.includes('PRIVATE'));
});

test('PROD monitor retains its project, method and secret guards', async () => {
  for (const [options, expected] of [[{ url: 'https://vspposovhdgvbeukoivh.supabase.co' }, 403],
    [{ secret: 'wrong' }, 401], [{ method: 'GET' }, 405]]) {
    const r = await invokeMonitor(options);
    assert.equal(r.status, expected);
    assert.equal(r.calls.length, 0);
    assert.equal(r.requests.length, 0);
  }
});

test('Office failure does not prevent successful policy email or change existing monitor result', async () => {
  const r = await invokeMonitor({ officeStatus: 503 });
  assert.equal(r.status, 200);
  assert.equal(officeAck(r).p_outcome, 'retry');
  assert.equal(emailAck(r).p_sent, true);
  assert.ok(r.logs.some(s => s.includes('Office event dispatch deferred')));
});

test('Email failure does not prevent Office delivery; email retry is independent', async () => {
  const r = await invokeMonitor({ emailStatus: 503 });
  assert.equal(r.status, 200);
  assert.equal(officeAck(r).p_outcome, 'sent');
  assert.equal(emailAck(r).p_sent, false);
  assert.equal(emailAck(r).p_error, 'EMAIL_HTTP_503');
});

test('Existing technical monitor failure does not discard either in-flight delivery', async () => {
  const r = await invokeMonitor({ monitorError: true });
  assert.equal(r.status, 503);
  assert.equal(officeAck(r).p_outcome, 'sent');
  assert.equal(emailAck(r).p_sent, true);
});

test('Missing Resend configuration leaves Office independent, and disabled Office leaves email independent', async () => {
  const missing = await invokeMonitor({ apiKey: '' });
  assert.equal(missing.status, 503);
  assert.equal(officeAck(missing).p_outcome, 'sent');
  assert.equal(emailAck(missing), undefined);
  const disabled = await invokeMonitor({ officeEnabled: 'false' });
  assert.equal(disabled.status, 200);
  assert.equal(officeAck(disabled), undefined);
  assert.equal(emailAck(disabled).p_sent, true);
});

test('An idle queue sends nothing and an unavailable manual email claim does not block Office', async () => {
  const idle = await invokeMonitor({ rows: [], officeRows: [] });
  assert.equal(idle.status, 200);
  assert.equal(idle.requests.length, 0);
  const unavailable = await invokeMonitor({ manualClaimError: true });
  assert.equal(unavailable.status, 200);
  assert.equal(officeAck(unavailable).p_outcome, 'sent');
  assert.equal(emailAck(unavailable), undefined);
});

test('PROD SQL extends, not replaces, existing outbox and backfills only unfinished current reviews', () => {
  const sql = readFileSync(new URL('../docs/sql/20261207_didit_manual_review_notifications_PROD.sql', import.meta.url), 'utf8');
  for (const term of ["rentulo_prod_release_target", "https://tfvgxrdjrpicgtvovehl.supabase.co", 'public.request_didit_live_privacy_action(uuid,text)',
    'pg_catalog.pg_get_expr', 'check ((%s) or event_type = %L)', "new.decision_reason is distinct from 'didit_manual_review_requested'",
    "'didit:manual:' || new.id::text", 'new.received_at', 'after insert on public.gdpr_subject_requests',
    'for update skip locked', 'q.email_claim_token=p_claim_token', 'r.status in (\'received\',\'verifying\',\'in_progress\')',
    "s.provider_status='In Review'", "p.account_status='active' and p.is_verified is false", 's.manual_case_id=r.id', 'r.received_at',
    'on conflict (event_id) do nothing', 'from public, anon, authenticated, service_role']) assert.ok(sql.includes(term), term);
  assert.doesNotMatch(sql, /create table|drop table|security definer|cron\.schedule|net\.http/i);
  assert.doesNotMatch(sql, /update public\.(gdpr_subject_requests|profiles|didit_verification_sessions)|new\.(subject_user_id|email|name)/i);
});
