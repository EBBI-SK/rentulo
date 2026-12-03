// Rentulo PROD -> Rentulo Office: aggregates only. Individual records never leave the server.
import { validCommissionMonth, summarizeCommissions } from './commissions.mjs';
// This module is runtime-neutral so authorization and date logic can be tested
// without connecting to a production database.
export const PROD_SUPABASE_URL = 'https://tfvgxrdjrpicgtvovehl.supabase.co';
const PRAGUE = 'Europe/Prague';
const TOKEN_FORMAT = /^[a-f0-9]{64}$/;
const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function response(payload, status = 200, extra = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extra
    }
  });
}

// Reject missing/weak secrets; never compare arbitrary-length bearer input.
// Contents are compared in constant work for correctly shaped 256-bit tokens.
export function secretMatches(input, configured) {
  if (!TOKEN_FORMAT.test(configured || '') || !TOKEN_FORMAT.test(input || '')) return false;
  let difference = 0;
  for (let i = 0; i < 64; i++) {
    difference |= input.charCodeAt(i) ^ configured.charCodeAt(i);
  }
  return difference === 0;
}

export function validDay(value) {
  if (typeof value !== 'string' || !DAY_FORMAT.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 2000 || year > 2100) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return Number.isFinite(utc.valueOf()) && utc.toISOString().slice(0, 10) === value;
}

export function pragueToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: PRAGUE,
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const fields = Object.fromEntries(parts.filter(p => ['year', 'month', 'day'].includes(p.type))
    .map(p => [p.type, p.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

// At UTC midnight Prague is at 01:00 or 02:00. The offset at that instant
// equals the offset at Prague midnight, including DST transition dates.
const offsetFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: PRAGUE, timeZoneName: 'longOffset', hour: '2-digit'
});
function midnightUtc(isoDay) {
  const [year, month, day] = isoDay.split('-').map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day);
  const offsetText = offsetFormatter.formatToParts(new Date(utcMidnight))
    .find(part => part.type === 'timeZoneName')?.value || '';
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offsetText);
  if (!match) throw new Error('Prague timezone offset unavailable');
  const offsetMinutes = (match[1] === '+' ? 1 : -1) *
    (Number(match[2]) * 60 + Number(match[3]));
  return new Date(utcMidnight - offsetMinutes * 60_000).toISOString();
}

export function pragueDayWindow(day) {
  if (!validDay(day)) throw new Error('Invalid calendar day');
  const [year, month, date] = day.split('-').map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, date) + 86_400_000)
    .toISOString().slice(0, 10);
  return { start: midnightUtc(day), end: midnightUtc(tomorrow) };
}

// Fixed, non-sensitive summaries. Raw cron SQL, credentials and job commands stay server-side.
const PROCESS_KEYS = [
  'no_show', 'notification_monitor', 'owner_transfer_retry', 'return_followups'
];
const PROCESS_STATES = new Set(['succeeded', 'failed', 'running', 'starting']);
function validTimestampOrNull(value) {
  return value === null || (typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)));
}
function validJob(job) {
  return job && typeof job.present === 'boolean' &&
    (job.active === null || typeof job.active === 'boolean') &&
    (job.last_state === null || PROCESS_STATES.has(job.last_state)) &&
    validTimestampOrNull(job.last_finished_at) &&
    validTimestampOrNull(job.last_started_at) &&
    (!job.present || typeof job.active === 'boolean');
}
function cleanJob(job) {
  return {present:job.present, active:job.active, last_state:job.last_state,
    last_started_at:job.last_started_at, last_finished_at:job.last_finished_at};
}
function validExpiration(expiry) {
  return expiry && validJob(expiry.job) &&
    validTimestampOrNull(expiry.response_at) &&
    (expiry.response_at === null ? expiry.outcome === null :
      ['completed', 'blocked', 'failed'].includes(expiry.outcome));
}
function validProcessSummary(summary) {
  if (!summary || !summary.jobs || typeof summary.jobs !== 'object' ||
      Object.keys(summary.jobs).length !== PROCESS_KEYS.length ||
      !validTimestampOrNull(summary.worker_last_success_at) ||
      !validExpiration(summary.expiration)) return false;
  return PROCESS_KEYS.every(key => validJob(summary.jobs[key]));
}

// Verify the existing PROD Stripe credential with one bounded, read-only
// request. Never return the balance, provider response, credential or error.
export async function checkStripeLive(secret, fetcher = globalThis.fetch) {
  if (typeof secret !== 'string' || !secret) return 'unverified';
  if (!/^(sk|rk)_live_/.test(secret)) return 'attention';
  try {
    const reply = await fetcher('https://api.stripe.com/v1/balance', {
      method: 'GET', redirect: 'error', cache: 'no-store',
      headers: { Authorization: `Bearer ${secret}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(3000)
    });
    if (reply.status !== 200) {
      try { await reply.body?.cancel?.(); } catch { /* Do not inspect provider errors. */ }
      return 'attention';
    }
    const value = await reply.json();
    return value?.object === 'balance' && value.livemode === true ? 'ok' : 'attention';
  } catch {
    return 'attention';
  }
}

// Public provider-reported status, not a test of our account or sending key.
// Do not send the Resend key to the status page, or widen its permissions.
export async function checkResendStatus(fetcher = globalThis.fetch) {
  try {
    const reply = await fetcher('https://resend-status.com/api/v2/summary.json', {
      method: 'GET', redirect: 'error', cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000)
    });
    if (reply.status !== 200) {
      try { await reply.body?.cancel?.(); } catch { /* No provider payload is exposed. */ }
      return 'unverified';
    }
    const value = await reply.json();
    const indicator = value?.status?.indicator;
    if (['minor','major','critical','maintenance'].includes(indicator)) return 'attention';
    return indicator === 'none' ? 'ok' : 'unverified';
  } catch {
    return 'unverified';
  }
}

// Only evidence of a recent provider acceptance, never inbox delivery or a
// new message. No recent mail on a quiet day is not an incident.
async function checkRecentEmail(readRecentEmail, current) {
  try {
    if (typeof readRecentEmail !== 'function') return 'unverified';
    const recent = await readRecentEmail(current);
    return recent === true ? 'recent' : recent === false ? 'none' : 'unverified';
  } catch {
    return 'unverified';
  }
}

// Credit is independent of evidence of SMS delivery. Keep the existing Office
// status contract; active SMS with unavailable credit/configuration needs attention.
// POST /simple/info reads credit only; never use the transactional endpoint.
export async function checkBulkGateCredit(getEnv, fetcher = globalThis.fetch) {
  const mode = (getEnv('SMS_SEND_MODE') || 'disabled').trim();
  if (!['disabled','dry_run','live'].includes(mode)) return 'attention';
  const live = mode === 'live';
  const unavailable = live ? 'attention' : 'unverified';
  const rawId = getEnv('BULKGATE_APPLICATION_ID') || '';
  const token = getEnv('BULKGATE_APPLICATION_TOKEN') || '';
  if (!rawId && !token) return live ? 'attention' : 'pending';
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0 || token.length < 10) return unavailable;
  try {
    const reply = await fetcher('https://portal.bulkgate.com/api/1.0/simple/info', {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({application_id: id, application_token: token}),
      signal: AbortSignal.timeout(3000)
    });
    if (reply.status !== 200) {
      try { await reply.body?.cancel?.(); } catch { /* No provider payload is exposed. */ }
      return unavailable;
    }
    const value = await reply.json();
    const credit = value?.data?.credit;
    if (value?.error || typeof credit !== 'number' || !Number.isFinite(credit) ||
        typeof value.data.currency !== 'string' || !value.data.currency.trim()) return unavailable;
    return credit > 0 ? (live ? 'credit_ok_live' : 'credit_ok') : live ? 'attention' : 'no_credit';
  } catch {
    return unavailable;
  }
}

export function createStatsHandler({ getEnv, createCounter, readProcesses, readRecentEmail, readCommissionRows, ecbFetch, rateCache,
  stripeFetch = globalThis.fetch, notificationFetch = globalThis.fetch,
  now = () => new Date() }) {
  return async function statsHandler(request) {
    if (request.method !== 'GET') {
      return response({ error: 'method_not_allowed' }, 405, { allow: 'GET' });
    }
    const secret = getEnv('RENTULO_OFFICE_STATS_SECRET');
    if (!TOKEN_FORMAT.test(secret || '')) {
      return response({ error: 'integration_unavailable' }, 503);
    }
    if (!secretMatches(request.headers.get('x-rentulo-office-stats-secret'), secret)) {
      return response({ error: 'unauthorized' }, 401);
    }
    // Prevent TEST/PROD mixing even if a deployment is misconfigured.
    if (getEnv('SUPABASE_URL') !== PROD_SUPABASE_URL) {
      return response({ error: 'integration_unavailable' }, 503);
    }
    let url;
    try { url = new URL(request.url); }
    catch { return response({ error: 'bad_request' }, 400); }
    // Keep the original ?day=... API untouched. The new authenticated process
    // summary is deliberately a separate read-only view on this same endpoint.
    if (url.searchParams.get('view') === 'commissions') {
      const month = url.searchParams.get('month');
      if (url.searchParams.size !== 2 || !validCommissionMonth(month)) {
        return response({error:'bad_request'},400);
      }
      try {
        if (typeof readCommissionRows !== 'function') throw Error('Commission reader unavailable');
        const summary = await summarizeCommissions(await readCommissionRows(month), month, {
          stripeSecret:getEnv('STRIPE_SECRET_KEY'),stripeFetch,ecbFetch,rateCache
        });
        return response({source:'rentulo-prod',view:'commissions',month,timezone:PRAGUE,...summary});
      } catch {
        console.error('Rentulo Office commission summary unavailable');
        return response({error:'unavailable'},503);
      }
    }
    if (url.searchParams.has('view')) {
      if (url.searchParams.size !== 1 || url.searchParams.get('view') !== 'processes') {
        return response({ error: 'bad_request' }, 400);
      }
      try {
        if (typeof readProcesses !== 'function') throw new Error('Process reader missing');
        // Parallel probes preserve the existing Office request time budget.
        // This runs only after the method, secret, PROD URL and view checks.
        const [summary, stripe, resend, email, bulkgate] = await Promise.all([
          readProcesses(),
          checkStripeLive(getEnv('STRIPE_SECRET_KEY'), stripeFetch),
          checkResendStatus(notificationFetch),
          checkRecentEmail(readRecentEmail, now()),
          checkBulkGateCredit(getEnv, notificationFetch)
        ]);
        if (!validProcessSummary(summary)) throw new Error('Invalid process summary');
        const jobs = Object.fromEntries(PROCESS_KEYS.map(key => [key, cleanJob(summary.jobs[key])]));
        const expiry = summary.expiration;
        return response({ source: 'rentulo-prod', view: 'processes',
          checked_at: now().toISOString(), jobs,
          worker: { last_success_at: summary.worker_last_success_at },
          expiration: { job: cleanJob(expiry.job), response_at: expiry.response_at, outcome: expiry.outcome },
          stripe, notifications: {resend, email, bulkgate}
        });
      } catch {
        console.error('Rentulo Office process summary unavailable');
        return response({ error: 'unavailable' }, 503);
      }
    }
    if ([...url.searchParams.keys()].some(key => key !== 'day') ||
        url.searchParams.getAll('day').length > 1) {
      return response({ error: 'bad_request' }, 400);
    }
    const day = url.searchParams.get('day') ?? pragueToday(now());
    if (!validDay(day)) return response({ error: 'bad_request' }, 400);

    try {
      const { start, end } = pragueDayWindow(day);
      const count = createCounter();
      const [usersTotal, usersDay, offersTotal, offersDay, reservationsTotal, reservationsDay] = await Promise.all([
        count('profiles', null, null),
        count('profiles', start, end),
        count('offers', null, null),
        count('offers', start, end),
        count('reservations', null, null),
        count('reservations', start, end)
      ]);
      if (![usersTotal, usersDay, offersTotal, offersDay, reservationsTotal, reservationsDay]
        .every(value => Number.isSafeInteger(value) && value >= 0)) {
        throw new Error('Invalid database count');
      }
      return response({
        source: 'rentulo-prod', day, timezone: PRAGUE,
        users: { total: usersTotal, day: usersDay },
        offers: { total: offersTotal, day: offersDay },
        reservations: { total: reservationsTotal, day: reservationsDay }
      });
    } catch {
      // Do not emit SQL errors, secrets or any partial totals to the client.
      console.error('Rentulo Office statistics count unavailable');
      return response({ error: 'unavailable' }, 503);
    }
  };
}
