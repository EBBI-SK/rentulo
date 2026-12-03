// Aggregates from Rentulo PROD for authenticated Rentulo Office server.
// Financial records remain read-only; only verified public ECB rates may be persisted.
// Deploy ONLY to project tfvgxrdjrpicgtvovehl with --no-verify-jwt: a dedicated
// 256-bit header secret is verified inside the handler. Never invoke in a browser.
// Neither the secret Supabase key nor individual records are returned.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { createStatsHandler, PROD_SUPABASE_URL } from './core.mjs';

type Runtime = {
  serve(handler: (request: Request) => Response | Promise<Response>): void;
  env: { get(name: string): string | undefined };
};
const runtime = (globalThis as typeof globalThis & { Deno: Runtime }).Deno;
const env = (name: string) => runtime.env.get(name);

function readDatabaseKey(): string {
  // Prefer the current server-side Supabase secret key. The legacy service
  // role key is retained as a fallback while Rentulo completes migration.
  let key: unknown;
  try {
    const secretKeys = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}');
    key = secretKeys?.default;
  } catch { /* Fail closed unless the existing legacy key is configured. */ }
  if (typeof key === 'string' && key.length > 0) return key;
  return env('SUPABASE_SERVICE_ROLE_KEY') || '';
}

const CRON_JOBS = {
  no_show: 'rentulo-paid-no-show-every-minute',
  notification_monitor: 'rentulo-prod-notification-monitor-5min',
  owner_transfer_retry: 'rentulo-retry-owner-transfers-every-5-minutes',
  return_followups: 'rentulo-return-followups-every-minute',
  reservation_expiration: 'rentulo-expire-reservations-every-5-minutes'
} as const;

function isoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(time.getTime())) throw new Error('Invalid process timestamp');
  return time.toISOString();
}

// Only the existing authenticated ?view=processes calls this reader.
// A warm isolate reuses one short-lived Postgres pool; only one bounded,
// read-only snapshot query is needed instead of two sequential connections.
let processDbPromise: Promise<any> | null = null;
async function processDatabase(dbUrl: string) {
  if (!processDbPromise) {
    processDbPromise = import('npm:postgres@3.4.7')
      .then(({ default: postgres }) => postgres(dbUrl, {
        max: 1, prepare: false, connect_timeout: 3,
        idle_timeout: 20, max_lifetime: 60
      }))
      .catch(error => { processDbPromise = null; throw error; });
  }
  return processDbPromise;
}

// Server-only storage of public ECB observations selected for conversion days.
// This is independent of financial records; reads/writes happen only within the
// existing authenticated PROD commissions view after source verification.
type CommissionRateRow = { day: string; rate_day: string; rate_scaled: string };
async function commissionRateDatabase() {
  const dbUrl = env('SUPABASE_DB_URL') || '';
  if (!dbUrl || env('SUPABASE_URL') !== PROD_SUPABASE_URL) throw Error('Rate storage unavailable');
  return processDatabase(dbUrl);
}
async function selectCommissionRateCache(tx: any, days: string[]) {
  return tx`
    select to_char(conversion_day,'YYYY-MM-DD') as day,
           to_char(rate_day,'YYYY-MM-DD') as rate_day, rate_scaled::text as rate_scaled
    from public.office_commission_ecb_rates
    where conversion_day in (
      select value::date from jsonb_array_elements_text(${JSON.stringify(days)}::text::jsonb)
    )
  `;
}
async function readCommissionRateCache(days: string[]) {
  const db = await commissionRateDatabase();
  return db.begin('read only', async (tx: any) => {
    await tx`set local statement_timeout = '1500ms'`;
    return selectCommissionRateCache(tx, days);
  });
}
async function saveCommissionRateCache(rows: CommissionRateRow[]) {
  const db = await commissionRateDatabase();
  return db.begin(async (tx: any) => {
    await tx`set local statement_timeout = '1500ms'`;
    await tx`set local lock_timeout = '1000ms'`;
    await tx`
      insert into public.office_commission_ecb_rates(conversion_day, rate_day, rate_scaled)
      select day::date, rate_day::date, rate_scaled::bigint
      from jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb)
        as rates(day text, rate_day text, rate_scaled text)
      order by day
      on conflict (conversion_day) do nothing
    `;
    return selectCommissionRateCache(tx, rows.map(row => row.day));
  });
}

// Closed reservations only; financial evidence stays inside the trusted server.
// This query counts ambiguous cases instead of silently turning them into zero.
// Period is the existing Prague confirmed-return basis, with the old fallback
// date used ONLY to locate exceptions for review (never to book revenue).
async function readCommissionRows(month: string) {
  const dbUrl = env('SUPABASE_DB_URL') || '';
  if (!dbUrl || env('SUPABASE_URL') !== PROD_SUPABASE_URL) throw Error('Commission source unavailable');
  const start = month === 'all' ? null : month + '-01';
  const db = await processDatabase(dbUrl);
  return db.begin('read only', async (tx: any) => {
    await tx`set local statement_timeout = '3500ms'`;
    return tx`
      with closed as (
        select r.id as reservation_id, r.owner_id, r.gdpr_finalized_at as returned_at,
          (coalesce(r.gdpr_finalized_at,p.transfer_created_at) at time zone 'Europe/Prague')::date as day,
          p.platform_fee_amount as commission_czk,
          coalesce(r.status::text = 'returned' and r.gdpr_finalized_at is not null
            and r.gdpr_finalized_at <= now()
            and p.provider = 'stripe' and p.status::text = 'paid' and p.currency = 'czk'
            and p.owner_id = r.owner_id and p.payer_id = r.renter_id
            and p.platform_fee_amount > 0 and p.owner_payout >= 0
            and p.amount_total::bigint = p.platform_fee_amount::bigint + p.owner_payout::bigint
            and p.stripe_amount_total_minor = p.amount_total::bigint * 100
            and p.stripe_payment_intent_status = 'succeeded'
            and p.stripe_payment_intent_id ~ '^pi_[A-Za-z0-9_-]+$'
            and p.stripe_charge_id ~ '^ch_[A-Za-z0-9_-]+$'
            and p.refund_status = 'not_requested' and p.stripe_refund_amount_minor = 0
            and p.transfer_status = 'succeeded' and p.transfer_created_at >= r.gdpr_finalized_at
            and p.transfer_created_at <= now()
            and p.stripe_transfer_id ~ '^tr_[A-Za-z0-9_-]+$'
            and p.stripe_transfer_amount_minor > 0
            and p.stripe_transfer_currency ~ '^[a-z]{3}$'
            and p.stripe_transfer_currency = p.stripe_charge_balance_currency
            and p.stripe_charge_balance_amount_minor >= p.stripe_transfer_amount_minor
            and not exists(select 1 from public.stripe_card_disputes d where d.reservation_id=r.id)
            and not exists(select 1 from public.reservation_dispute_settlements s where s.reservation_id=r.id),false) as verified
        from public.reservations r
        left join public.payments p on p.reservation_id=r.id
        where r.status::text in ('returned','no_show')
      ), scoped as (
        select reservation_id,owner_id,returned_at,day,commission_czk,verified from closed
        where ${start}::date is null or day is null or
          (day >= ${start}::date and day < (${start}::date + interval '1 month'))
      ), extensions as (
        select p.day, e.platform_fee_amount as commission_czk, e.stripe_charge_id as charge_id,
          e.stripe_payment_intent_id as intent_id, e.amount_total::bigint * 100 as charge_total_minor,
          coalesce(e.owner_id=p.owner_id and e.currency='czk' and e.platform_fee_amount > 0
            and e.owner_payout >= 0 and e.amount_total::bigint=e.platform_fee_amount::bigint+e.owner_payout::bigint
            and e.paid_at is not null and e.paid_at <= p.returned_at
            and e.stripe_charge_id ~ '^ch_[A-Za-z0-9_-]+$'
            and e.stripe_payment_intent_id ~ '^pi_[A-Za-z0-9_-]+$'
            and ((e.owner_payout=0 and e.transfer_status='not_created' and nullif(btrim(e.stripe_transfer_id),'') is null
                  and nullif(btrim(e.stripe_transfer_currency),'') is null
                  and coalesce(e.stripe_transfer_amount_minor,0)=0)
              or (e.owner_payout>0 and e.transfer_status='succeeded' and e.stripe_transfer_id ~ '^tr_[A-Za-z0-9_-]+$'
                  and e.stripe_transfer_currency='czk' and e.stripe_transfer_amount_minor=e.owner_payout::bigint*100))
            and not exists(select 1 from public.payments x where x.stripe_charge_id=e.stripe_charge_id
                          or x.stripe_payment_intent_id=e.stripe_payment_intent_id or x.stripe_transfer_id=e.stripe_transfer_id)
            and not exists(select 1 from public.reservation_extensions x where x.id<>e.id and
              (x.stripe_charge_id=e.stripe_charge_id or x.stripe_payment_intent_id=e.stripe_payment_intent_id
                or x.stripe_transfer_id=e.stripe_transfer_id)),false) as verified
        from scoped p join public.reservation_extensions e on e.reservation_id=p.reservation_id
        where p.verified and e.status='paid' and e.platform_fee_amount<>0
      ), sources as (
        select case when verified then 'original' else 'review' end as kind,
          case when verified then to_char(day,'YYYY-MM-DD') end as day,
          case when verified then commission_czk end as commission_czk,
          null::text as charge_id, null::text as intent_id, null::bigint as charge_total_minor
        from scoped
        union all
        select case when verified then 'extension' else 'review' end,
          case when verified then to_char(day,'YYYY-MM-DD') end,
          case when verified then commission_czk end,
          case when verified then charge_id end, case when verified then intent_id end,
          case when verified then charge_total_minor end
        from extensions
      )
      select kind,day,commission_czk,charge_id,intent_id,charge_total_minor,count(*)::text as count
      from sources group by kind,day,commission_czk,charge_id,intent_id,charge_total_minor
      order by kind,day,commission_czk,charge_id
    `;
  });
}

async function readProcesses() {
  const started = Date.now();
  let phase = 'configuration';
  try {
    const dbUrl = env('SUPABASE_DB_URL') || '';
    if (!dbUrl || env('SUPABASE_URL') !== PROD_SUPABASE_URL) {
      throw new Error('Production database connection unavailable');
    }
    phase = 'driver';
    const db = await processDatabase(dbUrl);
    phase = 'connect';
    const connection = await db.reserve();
    let rows;
    try {
      phase = 'snapshot';
      // Starting from the existing singleton worker heartbeat ensures that
      // it exists, even if a cron job is temporarily missing. Do not select
      // job commands or any reservation, user or payment information.
      rows = await connection`
        select p.jobname, p.active, p.last_state, p.last_started_at,
               p.last_finished_at, worker.last_success_at as worker_last_success_at,
               expiry.response_at, expiry.status_code as expiration_http_status,
               expiry.outcome as expiration_outcome
        from (
          select last_success_at
          from public.reservation_notification_worker_health
          where singleton = true limit 1
        ) worker
        left join lateral (
          select j.jobname, j.active, r.status as last_state,
                 r.start_time as last_started_at, r.end_time as last_finished_at
          from cron.job j
          left join lateral (
            select status, start_time, end_time
            from cron.job_run_details d
            where d.jobid = j.jobid
            order by d.runid desc limit 1
          ) r on true
          where j.jobname in (
            'rentulo-paid-no-show-every-minute',
            'rentulo-prod-notification-monitor-5min',
            'rentulo-retry-owner-transfers-every-5-minutes',
            'rentulo-return-followups-every-minute',
            'rentulo-expire-reservations-every-5-minutes'
          )
        ) p on true
        left join lateral (
          select r.created as response_at, r.status_code, marker.value as outcome
          from net._http_response r
          cross join lateral jsonb_each_text(
            case when jsonb_typeof(r.headers) = 'object'
                 then r.headers else '{}'::jsonb end
          ) marker
          where r.created >= now() - interval '15 minutes'
            and lower(marker.key) = 'x-rentulo-expiration-result'
            and marker.value in ('completed', 'blocked', 'failed')
          order by r.created desc, r.id desc
          limit 1
        ) expiry on true
      `;
    } finally {
      connection.release();
    }
    phase = 'validation';
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > Object.keys(CRON_JOBS).length) {
      throw new Error('Invalid process health rows');
    }
    const byName = new Map();
    for (const row of rows) {
      if (row.jobname === null) continue; // Missing jobs remain explicitly absent.
      if (!Object.values(CRON_JOBS).includes(row.jobname) || byName.has(row.jobname)) {
        throw new Error('Unexpected process name');
      }
      byName.set(row.jobname, row);
    }
    const jobs = Object.fromEntries(Object.entries(CRON_JOBS).map(([key, name]) => {
      const item = byName.get(name);
      if (!item) return [key, {present: false, active: null, last_state: null,
        last_started_at: null, last_finished_at: null}];
      if (typeof item.active !== 'boolean') throw new Error('Invalid cron active state');
      const state = item.last_state;
      return [key, {present: true, active: item.active,
        last_state: ['succeeded', 'failed', 'running', 'starting'].includes(state) ? state : null,
        last_started_at: isoTimestamp(item.last_started_at),
        last_finished_at: isoTimestamp(item.last_finished_at)}];
    }));
    // Keep the four existing job keys unchanged for deployed Office clients.
    // The expiry job and its latest independently observed HTTP result are
    // exposed together; no response body or raw headers leave the database.
    const { reservation_expiration: expirationJob, ...existingJobs } = jobs;
    const responseAt = isoTimestamp(rows[0].response_at);
    const rawOutcome = rows[0].expiration_outcome;
    const httpStatus = rows[0].expiration_http_status;
    const outcome = responseAt === null ? null :
      httpStatus === 200 && (rawOutcome === 'completed' || rawOutcome === 'blocked')
        ? rawOutcome : 'failed';
    return { jobs: existingJobs,
      worker_last_success_at: isoTimestamp(rows[0].worker_last_success_at),
      expiration: { job: expirationJob, response_at: responseAt, outcome }
    };
  } catch (error) {
    // Log a safe diagnostic category, not SQL, credentials, connection strings,
    // DB errors or user data. The caller still receives only {error:'unavailable'}.
    const rawCode = (error && typeof error === 'object' && 'code' in error) ?
      String(error.code) : '';
    const code = /^[A-Z0-9_]{2,20}$/.test(rawCode) ? rawCode : 'unknown';
    console.error('Rentulo Office process read failed', {
      phase, code, elapsed_ms: Date.now() - started
    });
    throw error;
  }
}

// Independent, bounded aggregate read. Failure must not hide cron/Stripe
// evidence. Only a boolean leaves this reader; no addresses or message IDs.
async function readRecentEmail(current: Date): Promise<boolean> {
  const key = readDatabaseKey();
  if (!key || env('SUPABASE_URL') !== PROD_SUPABASE_URL) {
    throw new Error('Production email evidence unavailable');
  }
  const db = createClient(PROD_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const start = new Date(current.getTime() - 24 * 60 * 60_000).toISOString();
  const { count, error } = await db.from('reservation_email_deliveries')
    .select('id', { head: true, count: 'exact' })
    .eq('status', 'sent').not('provider_message_id', 'is', null)
    .neq('provider_message_id', '')
    .gte('sent_at', start).lte('sent_at', current.toISOString())
    .abortSignal(AbortSignal.timeout(3000));
  if (error || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
    throw new Error('Production email evidence unavailable');
  }
  return count > 0;
}

runtime.serve(createStatsHandler({
  readProcesses, readRecentEmail, readCommissionRows,
  ecbFetch: globalThis.fetch,
  rateCache: { read: readCommissionRateCache, save: saveCommissionRateCache },
  getEnv: env,
  createCounter() {
    const key = readDatabaseKey();
    if (!key || env('SUPABASE_URL') !== PROD_SUPABASE_URL) {
      throw new Error('Rentulo PROD database configuration missing');
    }
    const db = createClient(PROD_SUPABASE_URL, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    return async (table: string, start: string | null, end: string | null): Promise<number> => {
      if (table !== 'offers' && table !== 'reservations' && table !== 'profiles') {
        throw new Error('Unsupported statistics table');
      }
      // count=exact + head=true returns no rows, only an aggregate count.
      let query = db.from(table).select('id', { head: true, count: 'exact' });
      if (table === 'profiles') query = query.eq('account_status', 'active');
      if (start && end) query = query.gte('created_at', start).lt('created_at', end);
      const { count, error } = await query;
      if (error || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
        throw new Error('Rentulo PROD count query failed');
      }
      return count;
    };
  }
}));
