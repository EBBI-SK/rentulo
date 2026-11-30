import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  PROD_SUPABASE_URL, createStatsHandler, pragueDayWindow, pragueToday,
  secretMatches, validDay, checkStripeLive, checkResendStatus, checkBulkGateCredit
} from '../supabase/functions/office-platform-stats/core.mjs';

const token = 'a'.repeat(64);
function fixture({secret=token,dbUrl=PROD_SUPABASE_URL,fail=null,counts=[42,2,30,2,11,1],clock='2026-11-18T11:00:00Z',readProcesses,stripeSecret,stripeFetch,
  readRecentEmail,notificationFetch=async()=>new Response('{}'),notificationEnv={}}={}) {
  const calls=[];
  let initialized=0;
  const getEnv=name=>({...notificationEnv,RENTULO_OFFICE_STATS_SECRET:secret,SUPABASE_URL:dbUrl,STRIPE_SECRET_KEY:stripeSecret})[name];
  const handler=createStatsHandler({getEnv,readProcesses,stripeFetch,readRecentEmail,notificationFetch,now:()=>new Date(clock),createCounter:()=>{
    initialized++;
    return async (table,start,end)=>{
      calls.push({table,start,end});
      if(fail===table || fail==='all') throw Error('Sensitive SQL failure');
      return counts[calls.length-1];
    };
  }});
  const request=(path='?day=2026-11-18',supplied=token,method='GET')=>new Request(
    `https://prod.supabase.co/functions/v1/office-platform-stats${path}`,
    {method,headers:{'x-rentulo-office-stats-secret':supplied}}
  );
  return {handler,request,calls,initialized:()=>initialized};
}

test('requires a correctly shaped 256-bit token without accepting prefixes',()=>{
  assert.equal(secretMatches(token,token),true);
  for(const candidate of ['',token.slice(0,-1),token+'b','b'+token.slice(1),'A'.repeat(64),'xyz']) {
    assert.equal(secretMatches(candidate,token),false);
  }
  assert.equal(secretMatches(token,'short'),false);
});

test('rejects unauthorized calls before any database initialization',async()=>{
  const fx=fixture();
  for(const bad of ['',token.slice(0,-1),'f'.repeat(64)]) {
    const response=await fx.handler(fx.request('',bad));
    assert.equal(response.status,401);
    assert.deepEqual(await response.json(),{error:'unauthorized'});
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.equal(response.headers.get('access-control-allow-origin'),null);
  }
  assert.equal(fx.initialized(),0);
  assert.equal(fx.calls.length,0);
});

test('missing secret, wrong environment and wrong HTTP method fail closed',async()=>{
  const none=fixture({secret:null});
  assert.equal((await none.handler(none.request())).status,503);
  assert.equal(none.initialized(),0);
  const missing=fixture({secret:'invalid'});
  assert.equal((await missing.handler(missing.request())).status,503);
  assert.equal(missing.initialized(),0);
  const testEnv=fixture({dbUrl:'https://vspposovhdgvbeukoivh.supabase.co'});
  assert.equal((await testEnv.handler(testEnv.request())).status,503);
  assert.equal(testEnv.initialized(),0);
  const wrongMethod=fixture();
  const res=await wrongMethod.handler(wrongMethod.request('',token,'POST'));
  assert.equal(res.status,405);
  assert.equal(res.headers.get('allow'),'GET');
  assert.equal(wrongMethod.initialized(),0);
});

test('date validation excludes nonexistent dates and unsupported query parameters',async()=>{
  assert.equal(validDay('2026-02-29'),false);
  assert.equal(validDay('2024-02-29'),true);
  assert.equal(validDay('2026-11-18'),true);
  assert.equal(validDay('2026-13-01'),false);
  assert.equal(validDay('2026-11-18Z'),false);
  const fx=fixture();
  for(const path of ['?day=2026-02-29','?day=x','?day=2026-11-18&day=2026-11-17',
    '?other=1','?day=2026-11-18&extra=1']) {
    assert.equal((await fx.handler(fx.request(path))).status,400,path);
  }
  assert.equal(fx.initialized(),0);
});

test('Prague day filter includes correct daylight-saving time windows',()=>{
  assert.deepEqual(pragueDayWindow('2026-03-29'),{
    start:'2026-03-28T23:00:00.000Z',end:'2026-03-29T22:00:00.000Z'});
  assert.deepEqual(pragueDayWindow('2026-10-25'),{
    start:'2026-10-24T22:00:00.000Z',end:'2026-10-25T23:00:00.000Z'});
  assert.deepEqual(pragueDayWindow('2026-11-18'),{
    start:'2026-11-17T23:00:00.000Z',end:'2026-11-18T23:00:00.000Z'});
  assert.equal(pragueToday(new Date('2026-11-17T23:30:00Z')),'2026-11-18');
});

test('authorized counts return exactly six aggregate numbers without row details',async()=>{
  const fx=fixture();
  const response=await fx.handler(fx.request());
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{
    source:'rentulo-prod',day:'2026-11-18',timezone:'Europe/Prague',
    users:{total:42,day:2},offers:{total:30,day:2},reservations:{total:11,day:1}
  });
  assert.deepEqual(fx.calls,[
    {table:'profiles',start:null,end:null},
    {table:'profiles',start:'2026-11-17T23:00:00.000Z',end:'2026-11-18T23:00:00.000Z'},
    {table:'offers',start:null,end:null},
    {table:'offers',start:'2026-11-17T23:00:00.000Z',end:'2026-11-18T23:00:00.000Z'},
    {table:'reservations',start:null,end:null},
    {table:'reservations',start:'2026-11-17T23:00:00.000Z',end:'2026-11-18T23:00:00.000Z'}
  ]);
  assert.equal(fx.initialized(),1);
});

test('without a day parameter it uses the current day in Europe/Prague',async()=>{
  const fx=fixture({clock:'2026-11-17T23:30:00Z'});
  const response=await fx.handler(fx.request(''));
  assert.equal(response.status,200);
  assert.equal((await response.json()).day,'2026-11-18');
});

test('database errors and invalid counts never return partial or invented totals',async()=>{
  const dbError=fixture({fail:'profiles'});
  const res=await dbError.handler(dbError.request());
  assert.equal(res.status,503);
  assert.deepEqual(await res.json(),{error:'unavailable'});
  const invalidCount=fixture({counts:[2,1,null,0,1,1]});
  const second=await invalidCount.handler(invalidCount.request());
  assert.equal(second.status,503);
  assert.deepEqual(await second.json(),{error:'unavailable'});
});


// A separate, strictly read-only process view; legacy offer and reservation
// counts must keep their exact existing URL, response shape and behavior.
const healthyJobs = Object.fromEntries(['no_show', 'notification_monitor',
  'owner_transfer_retry', 'return_followups'].map(key => [key, {
    present:true, active:true, last_state:'succeeded',
    last_started_at:'2026-11-18T10:59:00.000Z',
    last_finished_at:'2026-11-18T10:59:01.000Z'
  }]));
function sampleProcessSummary() {
  return {jobs: structuredClone(healthyJobs),
    worker_last_success_at:'2026-11-18T10:59:04.000Z',
    expiration: {job: structuredClone(healthyJobs.notification_monitor),
      response_at:'2026-11-18T10:59:03.000Z',outcome:'completed'}};
}

test('process view returns only whitelisted cron summaries and real worker pulse',async()=>{
  let reads=0;
  const fx=fixture({readProcesses:async()=>{reads++;return sampleProcessSummary();}});
  const res=await fx.handler(fx.request('?view=processes'));
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{source:'rentulo-prod',view:'processes',
    checked_at:'2026-11-18T11:00:00.000Z',jobs:healthyJobs,
    worker:{last_success_at:'2026-11-18T10:59:04.000Z'},
    expiration:sampleProcessSummary().expiration,stripe:'unverified',
    notifications:{resend:'unverified',email:'unverified',bulkgate:'pending'}});
  assert.equal(reads,1);
  assert.equal(fx.initialized(),0);
  assert.equal(fx.calls.length,0);
});

test('process view is inaccessible without authorization or on TEST',async()=>{
  let reads=0;
  const readProcesses=async()=>{reads++;return sampleProcessSummary();};
  const prod=fixture({readProcesses});
  assert.equal((await prod.handler(prod.request('?view=processes','b'.repeat(64)))).status,401);
  const testEnv=fixture({dbUrl:'https://vspposovhdgvbeukoivh.supabase.co',readProcesses});
  assert.equal((await testEnv.handler(testEnv.request('?view=processes'))).status,503);
  assert.equal(reads,0);
});

test('process view rejects all unsupported query combinations before reading DB',async()=>{
  let reads=0;
  const fx=fixture({readProcesses:async()=>{reads++;return sampleProcessSummary();}});
  for(const query of ['?view=logs','?view=processes&day=2026-11-18',
    '?view=processes&view=processes','?view=processes&debug=true']) {
    assert.equal((await fx.handler(fx.request(query))).status,400);
  }
  assert.equal(reads,0);
});

test('missing jobs, failures and stale timestamps remain visible; no fabricated green state',async()=>{
  const snapshot=sampleProcessSummary();
  snapshot.jobs.no_show={present:false,active:null,last_state:null,
    last_started_at:null,last_finished_at:null};
  snapshot.jobs.owner_transfer_retry.last_state='failed';
  snapshot.jobs.return_followups.last_finished_at='2026-11-01T11:00:01.000Z';
  snapshot.worker_last_success_at=null;
  const fx=fixture({readProcesses:async()=>snapshot});
  const res=await fx.handler(fx.request('?view=processes'));
  assert.equal(res.status,200);
  const data=await res.json();
  assert.equal(data.jobs.no_show.present,false);
  assert.equal(data.jobs.owner_transfer_retry.last_state,'failed');
  assert.equal(data.worker.last_success_at,null);
});

test('process read errors never expose partial data or SQL messages',async()=>{
  const fx=fixture({readProcesses:async()=>{throw Error('SECRET PG ERROR');}});
  const res=await fx.handler(fx.request('?view=processes'));
  assert.equal(res.status,503);
  assert.deepEqual(await res.json(),{error:'unavailable'});
  assert.equal(fx.initialized(),0);
});

test('invalid process results fail closed instead of leaking rows or command text',async()=>{
  for(const bad of [null,{jobs:{},worker_last_success_at:null},
    {...sampleProcessSummary(),worker_last_success_at:'wrong'},
    {...sampleProcessSummary(),jobs:{...healthyJobs,additional:{command:'SELECT secret'}}}]) {
    const fx=fixture({readProcesses:async()=>bad});
    const res=await fx.handler(fx.request('?view=processes'));
    assert.equal(res.status,503);
    assert.deepEqual(await res.json(),{error:'unavailable'});
  }
});


test('process view strips unrequested fields even from a nominally valid reader',async()=>{
  const snapshot=sampleProcessSummary();
  snapshot.jobs.no_show.command='SELECT internal_secret';
  const fx=fixture({readProcesses:async()=>snapshot});
  const res=await fx.handler(fx.request('?view=processes'));
  assert.equal(res.status,200);
  const data=await res.json();
  assert.equal(Object.hasOwn(data.jobs.no_show,'command'),false);
  assert.equal(JSON.stringify(data).includes('internal_secret'),false);
});

test('new-user counts must be nonnegative and never expose profile rows',async()=>{
 for(const invalid of [-1, null, NaN, 1.5]) {
   const fx=fixture({counts:[invalid,0,30,2,11,1]});
   const res=await fx.handler(fx.request());
   assert.equal(res.status,503);
   assert.deepEqual(await res.json(),{error:'unavailable'});
 }
 const fx=fixture();
 const data=await (await fx.handler(fx.request())).json();
 assert.deepEqual(Object.keys(data).sort(),['day','offers','reservations','source','timezone','users']);
 assert.deepEqual(Object.keys(data.users).sort(),['day','total']);
});

test('profile aggregate uses only active profiles and the existing created_at date filter',()=>{
 const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
 assert.match(source,/table !== 'offers' && table !== 'reservations' && table !== 'profiles'/);
 assert.match(source,/if \(table === 'profiles'\) query = query\.eq\('account_status', 'active'\)/);
 assert.match(source,/if \(start && end\) query = query\.gte\('created_at', start\)\.lt\('created_at', end\)/);
});

// Regression check for the production monitoring bottleneck. A warm Edge
// Function must not open and close a fresh database connection twice per call.
test('process monitoring reuses a bounded connection and reads one safe snapshot',()=>{
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  const processSource=source.split('async function readProcesses() {')[1].split('runtime.serve(')[0];
  assert.match(source,/let processDbPromise: Promise<any> \| null = null/);
  assert.match(source,/max: 1, prepare: false, connect_timeout: 3/);
  assert.match(processSource,/const connection = await db\.reserve\(\)/);
  assert.match(processSource,/connection\.release\(\)/);
  assert.equal((processSource.match(/await connection`/g)||[]).length,1);
  assert.match(processSource,/from cron\.job j/);
  assert.match(processSource,/from public\.reservation_notification_worker_health/);
  assert.doesNotMatch(processSource,/cron\.job\.command|select \*/i);
});

test('process failures log only safe phase, code and duration',()=>{
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  assert.match(source,/Rentulo Office process read failed/);
  assert.match(source,/phase, code, elapsed_ms:/);
  assert.doesNotMatch(source,/console\.error\([^;]*(?:dbUrl|error\.message)/);
});

test('expiration summary exposes only the cron and actual tagged HTTP result',async()=>{
  for(const [response_at,outcome] of [[null,null],['2026-11-18T10:59:03.000Z','blocked'],['2026-11-18T10:59:03.000Z','failed']]){
    const summary=sampleProcessSummary();
    summary.expiration={...summary.expiration,response_at,outcome,raw_headers:'private',raw_body:'private'};
    const fx=fixture({readProcesses:async()=>summary});
    const res=await fx.handler(fx.request('?view=processes'));
    assert.equal(res.status,200);
    const data=await res.json();
    assert.deepEqual(Object.keys(data.expiration).sort(),['job','outcome','response_at']);
    assert.equal(data.expiration.outcome,outcome);
    assert.equal(data.expiration.response_at,response_at);
    assert.equal(Object.keys(data.jobs).length,4);
  }
  for(const invalid of [{response_at:null,outcome:'completed'},
      {response_at:'bad',outcome:'completed'},
      {response_at:'2026-11-18T10:59:03.000Z',outcome:'unknown'}]){
    const summary=sampleProcessSummary();
    Object.assign(summary.expiration,invalid);
    const fx=fixture({readProcesses:async()=>summary});
    assert.equal((await fx.handler(fx.request('?view=processes'))).status,503);
  }
});

test('expiry monitoring reads existing pg_net results and never calls the expiration worker',()=>{
  const worker=readFileSync(new URL('../supabase/functions/expire-reservations/index.ts',import.meta.url),'utf8');
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  assert.match(worker,/headers\["x-rentulo-expiration-result"\] = outcome/);
  assert.match(worker,/summary\.blocked > 0 \? "blocked" : "completed"/);
  assert.match(source,/from net\._http_response r/);
  assert.match(source,/lower\(marker\.key\) = 'x-rentulo-expiration-result'/);
  assert.match(source,/interval '15 minutes'/);
  assert.match(source,/order by d\.runid desc limit 1/);
  assert.doesNotMatch(source,/net\.http_post\(/);
});

test('Stripe LIVE probe is read-only and exposes only a fixed status',async()=>{
  const mockKey='sk_live_mock_for_unit_test';
  const calls=[];
  const fetcher=async(url,options)=>{
    calls.push({url,options});
    return new Response(JSON.stringify({object:'balance',livemode:true,
      available:[{amount:123456,currency:'czk'}],pending:[],private:'do-not-return'}),{status:200});
  };
  const fx=fixture({readProcesses:async()=>sampleProcessSummary(),stripeSecret:mockKey,stripeFetch:fetcher});
  const response=await fx.handler(fx.request('?view=processes'));
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.stripe,'ok');
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'https://api.stripe.com/v1/balance');
  const opts=calls[0].options;
  assert.equal(opts.method,'GET');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.cache,'no-store');
  assert.equal(opts.headers.Authorization,'Bearer '+mockKey);
  assert.equal(opts.headers['Stripe-Account'],undefined);
  assert.equal(opts.body,undefined);
  assert.ok(opts.signal instanceof AbortSignal);
  assert.doesNotMatch(JSON.stringify(data),/123456|do-not-return|sk_live_|"available":|"pending":|"currency":/);
});

test('missing or TEST credentials and invalid Stripe replies cannot be green',async()=>{
  let called=0;
  const success=async()=>{called++;return new Response(JSON.stringify({object:'balance',livemode:true}));};
  assert.equal(await checkStripeLive(undefined,success),'unverified');
  assert.equal(await checkStripeLive('',success),'unverified');
  assert.equal(await checkStripeLive('sk_test_mock',success),'attention');
  assert.equal(await checkStripeLive('pk_live_mock',success),'attention');
  assert.equal(called,0);
  for(const [status,body] of [
    [200,{object:'balance',livemode:false}],[200,{object:'other',livemode:true}],
    [200,{object:'balance',livemode:'true'}],[200,null],
    [401,{error:'private'}],[403,{}],[429,{}],[500,{}]
  ]){
    const fetcher=async()=>new Response(JSON.stringify(body),{status});
    const fx=fixture({readProcesses:async()=>sampleProcessSummary(),
      stripeSecret:'sk_live_mock',stripeFetch:fetcher});
    const reply=await fx.handler(fx.request('?view=processes'));
    assert.equal(reply.status,200,'Stripe failure must not hide valid cron evidence');
    const data=await reply.json();
    assert.equal(data.stripe,'attention');
    assert.equal(data.jobs.no_show.last_state,'succeeded');
    assert.doesNotMatch(JSON.stringify(data),/private/);
  }
  assert.equal(await checkStripeLive('sk_live_mock',async()=>new Response('not json')),'attention');
  assert.equal(await checkStripeLive('sk_live_mock',async()=>{throw Error('network/timeout');}),'attention');
  assert.equal(await checkStripeLive('rk_live_mock',success),'ok');
});

test('Stripe is never called for daily statistics, invalid requests or TEST',async()=>{
  let called=0;
  const stripeFetch=async()=>{called++;throw Error('unexpected Stripe request');};
  const options={stripeSecret:'sk_live_mock',stripeFetch,readProcesses:async()=>sampleProcessSummary()};
  const fx=fixture(options);
  assert.equal((await fx.handler(fx.request())).status,200);
  assert.equal((await fx.handler(fx.request('?view=processes','b'.repeat(64)))).status,401);
  assert.equal((await fx.handler(fx.request('?view=processes',token,'POST'))).status,405);
  assert.equal((await fx.handler(fx.request('?view=processes&day=2026-11-18'))).status,400);
  const other=fixture({...options,dbUrl:'https://vspposovhdgvbeukoivh.supabase.co'});
  assert.equal((await other.handler(other.request('?view=processes'))).status,503);
  assert.equal(called,0);
});

test('Resend public status probe has no account credentials and fails closed on unknown status',async()=>{
  for(const [status,body,expected] of [
    [200,{status:{indicator:'none'},private:'ignore'},'ok'],
    [200,{status:{indicator:'minor'}},'attention'],
    [200,{status:{indicator:'major'}},'attention'],
    [200,{status:{indicator:'critical'}},'attention'],
    [200,{status:{indicator:'maintenance'}},'attention'],
    [200,{status:{indicator:'unknown'}},'unverified'],
    [200,{},'unverified'],[503,{},'unverified']
  ]){
    const fetcher=async(url,opts)=>{
      assert.equal(url,'https://resend-status.com/api/v2/summary.json');
      assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');
      assert.deepEqual(opts.headers,{Accept:'application/json'});
      assert.equal(opts.body,undefined);
      assert.ok(opts.signal instanceof AbortSignal);
      return new Response(JSON.stringify(body),{status});
    };
    assert.equal(await checkResendStatus(fetcher),expected);
  }
  assert.equal(await checkResendStatus(async()=>{throw Error('network');}),'unverified');
  assert.equal(await checkResendStatus(async()=>new Response('not json')),'unverified');
});

test('BulkGate checks credit without sending SMS or exposing the wallet, in inactive and live modes',async()=>{
  const config={BULKGATE_APPLICATION_ID:'123',BULKGATE_APPLICATION_TOKEN:'mock-secret-token'};
  const getEnv=env=>name=>env[name];
  let calls=0;
  const fetcher=(credit,status=200)=>async(url,opts)=>{
    calls++;
    assert.equal(url,'https://portal.bulkgate.com/api/1.0/simple/info');
    assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');
    assert.ok(opts.signal instanceof AbortSignal);
    assert.deepEqual(JSON.parse(opts.body),{application_id:123,application_token:'mock-secret-token'});
    return new Response(JSON.stringify({data:{credit,currency:'credits',wallet:'private'}}),{status});
  };
  assert.equal(await checkBulkGateCredit(getEnv({}),fetcher(1)),'pending');
  assert.equal(await checkBulkGateCredit(getEnv({BULKGATE_APPLICATION_ID:'123'}),fetcher(1)),'unverified');
  assert.equal(await checkBulkGateCredit(getEnv({SMS_SEND_MODE:'live'}),fetcher(1)),'attention');
  assert.equal(await checkBulkGateCredit(getEnv({SMS_SEND_MODE:'live',BULKGATE_APPLICATION_ID:'123'}),fetcher(1)),'attention');
  assert.equal(await checkBulkGateCredit(getEnv({...config,SMS_SEND_MODE:'invalid'}),fetcher(1)),'attention');
  assert.equal(calls,0);
  assert.equal(await checkBulkGateCredit(getEnv(config),fetcher(1)),'credit_ok');
  assert.equal(await checkBulkGateCredit(getEnv(config),fetcher(0)),'no_credit');
  assert.equal(await checkBulkGateCredit(getEnv(config),fetcher(-1)),'no_credit');
  assert.equal(await checkBulkGateCredit(getEnv(config),fetcher('5')),'unverified');
  assert.equal(await checkBulkGateCredit(getEnv(config),fetcher(1,401)),'unverified');
  assert.equal(await checkBulkGateCredit(getEnv(config),async()=>{throw Error('timeout');}),'unverified');
  assert.equal(await checkBulkGateCredit(getEnv(config),async()=>new Response(JSON.stringify({error:'authentication_failed',code:401}))), 'unverified');
  const live=getEnv({...config,SMS_SEND_MODE:'live'});
  assert.equal(await checkBulkGateCredit(live,fetcher(1)),'credit_ok_live');
  assert.equal(await checkBulkGateCredit(live,fetcher(0)),'attention');
  assert.equal(await checkBulkGateCredit(live,fetcher(-1)),'attention');
  assert.equal(await checkBulkGateCredit(live,fetcher('5')),'attention');
  assert.equal(await checkBulkGateCredit(live,fetcher(1,401)),'attention');
  assert.equal(await checkBulkGateCredit(live,async()=>{throw Error('timeout');}),'attention');
  assert.equal(await checkBulkGateCredit(live,async()=>new Response(JSON.stringify({error:'authentication_failed',code:401}))),'attention');
  assert.equal(await checkBulkGateCredit(getEnv({...config,SMS_SEND_MODE:'disabled'}),fetcher(1)),'credit_ok');
  assert.equal(await checkBulkGateCredit(getEnv({...config,SMS_SEND_MODE:'dry_run'}),fetcher(1)),'credit_ok');
  assert.equal(await checkBulkGateCredit(getEnv({...config,SMS_SEND_MODE:'dry_run'}),fetcher(0)),'no_credit');
});

test('notification evidence is independent, bounded to the process view and contains only fixed states',async()=>{
  let calls=0;
  const notificationFetch=async(url)=>{
    calls++;
    return new Response(JSON.stringify(url.includes('resend-status')?
      {status:{indicator:'none'},private:'private-status'}:
      {data:{credit:123456,currency:'credits',wallet:'private-wallet'}}));
  };
  let emailReads=0;
  const opts={readProcesses:async()=>sampleProcessSummary(),notificationFetch,
    notificationEnv:{BULKGATE_APPLICATION_ID:'123',BULKGATE_APPLICATION_TOKEN:'mock-secret-token'},
    readRecentEmail:async(current)=>{emailReads++;assert.equal(current.toISOString(),'2026-11-18T11:00:00.000Z');return true;}};
  const fx=fixture(opts);
  assert.equal((await fx.handler(fx.request())).status,200);
  assert.equal((await fx.handler(fx.request('?view=processes','b'.repeat(64)))).status,401);
  assert.equal((await fx.handler(fx.request('?view=processes',token,'POST'))).status,405);
  assert.equal((await fx.handler(fx.request('?view=processes&day=2026-11-18'))).status,400);
  const other=fixture({...opts,dbUrl:'https://vspposovhdgvbeukoivh.supabase.co'});
  assert.equal((await other.handler(other.request('?view=processes'))).status,503);
  assert.equal(calls,0);assert.equal(emailReads,0);
  const res=await fx.handler(fx.request('?view=processes'));
  assert.equal(res.status,200);
  const data=await res.json();
  assert.deepEqual(data.notifications,{resend:'ok',email:'recent',bulkgate:'credit_ok'});
  assert.equal(calls,2);assert.equal(emailReads,1);
  assert.doesNotMatch(JSON.stringify(data),/123456|private-status|private-wallet|mock-secret-token/);
  const active=fixture({...opts,notificationEnv:{...opts.notificationEnv,SMS_SEND_MODE:'live'}});
  const activeReply=await active.handler(active.request('?view=processes'));
  assert.equal(activeReply.status,200);
  const activeData=await activeReply.json();
  assert.deepEqual(activeData.notifications,{resend:'ok',email:'recent',bulkgate:'credit_ok_live'});
  assert.doesNotMatch(JSON.stringify(activeData),/123456|private-status|private-wallet|mock-secret-token/);
  for(const [readRecentEmail,expected] of [[async()=>false,'none'],[async()=>{throw Error('private db');},'unverified']]){
    const f=fixture({...opts,readRecentEmail,notificationFetch:async()=>{throw Error('network');}});
    const reply=await f.handler(f.request('?view=processes'));
    assert.equal(reply.status,200);
    const value=await reply.json();
    assert.equal(value.jobs.no_show.last_state,'succeeded');
    assert.equal(value.notifications.email,expected);
    assert.equal(value.notifications.resend,'unverified');
    assert.equal(value.notifications.bulkgate,'unverified');
    assert.doesNotMatch(JSON.stringify(value),/private db/);
  }
});

test('email monitoring reads only recent accepted-message evidence and never calls sending workers',()=>{
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  const read=source.split('async function readRecentEmail(current: Date)')[1].split('runtime.serve(')[0];
  assert.match(read,/from\('reservation_email_deliveries'\)/);
  assert.match(read,/head: true, count: 'exact'/);
  assert.match(read,/\.eq\('status', 'sent'\)\.not\('provider_message_id', 'is', null\)/);
  assert.match(read,/24 \* 60 \* 60_000/);
  assert.match(read,/\.gte\('sent_at', start\)\.lte\('sent_at', current\.toISOString\(\)\)/);
  assert.match(read,/AbortSignal\.timeout\(3000\)/);
  assert.doesNotMatch(read,/\.insert\(|\.update\(|\.delete\(|\.rpc\(|send-reservation-email/);
});

// Finance uses the same server-only authentication and never returns row identifiers.
import { summarizeCommissions, extensionChargeVerified, fetchCommissionRates } from '../supabase/functions/office-platform-stats/commissions.mjs';
const commissionRows = (extra={}) => [{kind:'original',day:'2026-11-30',commission_czk:70,count:'2',...extra}];
const commissionFeed = (lines=['2026-11-27,24.5','2026-11-30,25']) => async (url,options) => {
  assert.match(url,/^https:\/\/data-api\.ecb\.europa\.eu\/service\/data\/EXR\/D\.CZK\.EUR\.SP00\.A\?/);
  assert.equal(options.method,'GET');
  const end=new URL(url).searchParams.get('endPeriod');
  return new Response('TIME_PERIOD,OBS_VALUE\n'+lines.filter(line=>line.slice(0,10)<=end).join('\n'));
};
const extensionRow = {kind:'extension',day:'2026-11-30',commission_czk:15,count:'1',charge_id:'ch_privateExt',intent_id:'pi_privateExt',charge_total_minor:'15000'};
const stripeCharge = {object:'charge',id:'ch_privateExt',payment_intent:'pi_privateExt',livemode:true,status:'succeeded',paid:true,captured:true,currency:'czk',amount:15000,amount_captured:15000,amount_refunded:0,refunded:false,disputed:false,refunds:{object:'list',has_more:false,data:[]},receipt_email:'private@example.invalid'};
test('commission total uses the last published ECB day BEFORE return and rounds each fee separately',async()=>{
  const result=await summarizeCommissions(commissionRows(),'2026-11',{ecbFetch:commissionFeed()});
  assert.deepEqual(result,{state:'complete',eur_minor:572,czk_minor:14000,confirmed_count:2,review_count:0});
  const result2=await summarizeCommissions([...commissionRows(),{kind:'original',day:'2026-12-01',commission_czk:70,count:1}],'all',{ecbFetch:commissionFeed()});
  assert.equal(result2.eur_minor,852);assert.equal(result2.czk_minor,21000);
});
test('verified empty period is zero without ECB or Stripe; uncertain data is not zero',async()=>{
  const noFetch=async()=>{assert.fail('External service not needed');};
  assert.deepEqual(await summarizeCommissions([],'all',{ecbFetch:noFetch,stripeFetch:noFetch}),{state:'complete',eur_minor:0,czk_minor:0,confirmed_count:0,review_count:0});
  assert.deepEqual(await summarizeCommissions([{kind:'review',count:'3'}],'all',{ecbFetch:noFetch}),{state:'review',eur_minor:0,czk_minor:0,confirmed_count:0,review_count:3});
  assert.equal((await summarizeCommissions(commissionRows(),'all',{ecbFetch:async()=>new Response('',{status:503})})).eur_minor,null);
  assert.equal((await summarizeCommissions(commissionRows(),'all',{ecbFetch:commissionFeed(['2026-11-20,25'])})).state,'rate_unavailable');
  await assert.rejects(summarizeCommissions(commissionRows(),'2026-12'));
});
test('positive extension requires matching LIVE charge and explicit empty refund list',async()=>{
  const fetcher=async(url,options)=>{
    assert.match(url,/^https:\/\/api\.stripe\.com\/v1\/charges\/ch_privateExt\?expand%5B%5D=refunds$/);
    assert.equal(options.method,'GET');assert.equal(options.headers.Authorization,'Bearer sk_live_fake');
    return Response.json(stripeCharge);
  };
  const result=await summarizeCommissions([...commissionRows(),extensionRow],'all',{stripeSecret:'sk_live_fake',stripeFetch:fetcher,ecbFetch:commissionFeed()});
  assert.deepEqual(result,{state:'complete',eur_minor:633,czk_minor:15500,confirmed_count:3,review_count:0});
  for(const change of [{livemode:false},{amount_refunded:1},{refunded:true},{disputed:true},{refunds:null},{refunds:{object:'list',has_more:false,data:[{status:'pending'}]}},{payment_intent:'pi_other'}]){
    const result=await summarizeCommissions([...commissionRows(),extensionRow],'all',{stripeSecret:'sk_live_fake',stripeFetch:async()=>Response.json({...stripeCharge,...change}),ecbFetch:commissionFeed()});
    assert.equal(result.state,'review');assert.equal(result.eur_minor,572);assert.equal(result.review_count,1);
  }
  let calls=0;
  const result2=await summarizeCommissions([extensionRow,{...extensionRow,day:'2026-12-01'}],'all',{stripeSecret:'sk_live_fake',stripeFetch:async()=>{calls++;return Response.json(stripeCharge);}});
  assert.equal(calls,0);assert.equal(result2.review_count,2);assert.equal(result2.confirmed_count,0);
  assert.equal(await extensionChargeVerified({...extensionRow,charge_total_minor:15000},'sk_test_fake',fetcher),false);
});
test('commission route requires existing PROD secret and exact month; no source rows or Stripe IDs escape',async()=>{
  let reads=0;
  const create=(project=PROD_SUPABASE_URL)=>createStatsHandler({getEnv:name=>({RENTULO_OFFICE_STATS_SECRET:token,SUPABASE_URL:project})[name],
    createCounter:()=>{assert.fail('Stats count must not run');},readCommissionRows:async month=>{reads++;assert.equal(month,'all');return commissionRows({charge_id:'ch_private',extra:'private'});},ecbFetch:commissionFeed()});
  const req=(q,key=token,method='GET')=>new Request('https://prod.example/office-platform-stats'+q,{method,headers:{'x-rentulo-office-stats-secret':key}});
  const h=create();
  assert.equal((await h(req('?view=commissions&month=all','b'.repeat(64)))).status,401);
  assert.equal((await create('https://test.example')(req('?view=commissions&month=all'))).status,503);
  assert.equal((await h(req('?view=commissions&month=all',token,'POST'))).status,405);
  for(const q of ['?view=commissions','?view=commissions&month=2026-13','?view=commissions&month=all&month=2026-11','?view=commissions&month=all&debug=true'])assert.equal((await h(req(q))).status,400);
  assert.equal(reads,0);
  const res=await h(req('?view=commissions&month=all'));
  assert.equal(res.status,200);assert.equal(reads,1);
  const body=await res.json();
  assert.deepEqual(body,{source:'rentulo-prod',view:'commissions',month:'all',timezone:'Europe/Prague',state:'complete',eur_minor:572,czk_minor:14000,confirmed_count:2,review_count:0});
  assert.doesNotMatch(JSON.stringify(body),/private|stripe|charge_id/);
});
test('commission reader uses a bounded read-only transaction and existing financial evidence',()=>{
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  const read=source.split('async function readCommissionRows')[1].split('async function readProcesses')[0];
  assert.match(read,/db\.begin\('read only'/);assert.match(read,/statement_timeout/);
  assert.match(read,/public\.payments/);assert.match(read,/public\.reservation_extensions/);
  assert.match(read,/gdpr_finalized_at/);assert.match(read,/Europe\/Prague/);
  assert.match(read,/stripe_card_disputes/);assert.match(read,/reservation_dispute_settlements/);
  assert.match(read,/refund_status = 'not_requested'/);assert.match(read,/stripe_refund_amount_minor = 0/);
  assert.match(read,/case when verified then 'original' else 'review' end/);
  assert.match(read,/count\(\*\)::text/);assert.doesNotMatch(read,/\b(insert into|update public|delete from|select \*)\b/i);
});
