import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarizeCommissions } from '../supabase/functions/office-platform-stats/commissions.mjs';
import { createStatsHandler, PROD_SUPABASE_URL } from '../supabase/functions/office-platform-stats/core.mjs';

const original = (day='2026-11-28', commission_czk=70, count='1') => ({kind:'original',day,commission_czk,count});
const seed = {day:'2026-11-28',rate_day:'2026-11-27',rate_scaled:'24435000'};
const summary = {state:'complete',eur_minor:286,czk_minor:7000,confirmed_count:1,review_count:0};
function memoryRateCache(storage=new Map()) {
  return {
    storage, reads:0, writes:0,
    async read(days){this.reads++;return days.filter(day=>storage.has(day)).map(day=>storage.get(day));},
    async save(rows){this.writes++;for(const row of rows)if(!storage.has(row.day))storage.set(row.day,row);return rows.map(row=>storage.get(row.day));}
  };
}
function feed(lines=['2026-11-27,24.435','2026-11-30,24.409']) {
  return async (url,options)=>{
    const u=new URL(url);
    assert.equal(u.origin,'https://data-api.ecb.europa.eu');
    assert.equal(u.pathname,'/service/data/EXR/D.CZK.EUR.SP00.A');
    assert.equal(options.method,'GET');
    assert.equal(options.redirect,'error');
    const start=u.searchParams.get('startPeriod'),end=u.searchParams.get('endPeriod');
    return new Response('TIME_PERIOD,OBS_VALUE\n'+lines.filter(line=>line.slice(0,10)>=start&&line.slice(0,10)<=end).join('\n'));
  };
}
const offline=async()=>{throw Error('ECB unavailable');};

test('first completed PROD rental uses the official 27 November rate without calling ECB',async()=>{
  const cache=memoryRateCache(new Map([[seed.day,seed]]));
  let calls=0;
  const actual=await summarizeCommissions([original()],'all',{
    rateCache:cache,ecbFetch:async()=>{calls++;return offline();}
  });
  assert.deepEqual(actual,summary);
  assert.equal(calls,0);assert.equal(cache.writes,0);
  assert.deepEqual(await summarizeCommissions([original()],'2026-11',{rateCache:cache,ecbFetch:offline}),summary);
});

test('an uncached date is fetched once, persisted and survives a new function instance',async()=>{
  const storage=new Map(), first=memoryRateCache(storage);
  assert.deepEqual(await summarizeCommissions([original()],'all',{rateCache:first,ecbFetch:feed()}),summary);
  assert.deepEqual(storage.get(seed.day),seed);
  assert.equal(first.writes,1);
  const second=memoryRateCache(storage);
  let calls=0;
  assert.deepEqual(await summarizeCommissions([original()],'all',{rateCache:second,ecbFetch:async()=>{calls++;return offline();}}),summary);
  assert.equal(calls,0);assert.equal(second.writes,0);
});

test('missing dates never borrow old stored rates; known dates are never overwritten',async()=>{
  const cache=memoryRateCache(new Map([[seed.day,seed]]));
  const rows=[original(),original('2026-12-01')];
  const unavailable=await summarizeCommissions(rows,'all',{rateCache:cache,ecbFetch:offline});
  assert.equal(unavailable.state,'rate_unavailable');assert.equal(unavailable.eur_minor,null);assert.equal(unavailable.czk_minor,14000);
  const restored=await summarizeCommissions(rows,'all',{rateCache:cache,ecbFetch:feed()});
  assert.equal(restored.state,'complete');assert.equal(restored.eur_minor,573);
  assert.deepEqual(cache.storage.get(seed.day),seed);
  assert.deepEqual(cache.storage.get('2026-12-01'),{day:'2026-12-01',rate_day:'2026-11-30',rate_scaled:'24409000'});
});

test('cached rates cannot hide refund or dispute review, or changes in verified amounts',async()=>{
  const cache=memoryRateCache(new Map([[seed.day,seed]]));
  const result=await summarizeCommissions([original(seed.day,140),{kind:'review',count:'1'}],'all',{rateCache:cache,ecbFetch:offline});
  assert.deepEqual(result,{state:'review',eur_minor:573,czk_minor:14000,confirmed_count:1,review_count:1});
  const empty=await summarizeCommissions([],'all',{rateCache:cache,ecbFetch:offline});
  assert.deepEqual(empty,{state:'complete',eur_minor:0,czk_minor:0,confirmed_count:0,review_count:0});
  assert.equal(cache.reads,1);assert.equal(cache.writes,0);
});

test('invalid persisted rate metadata and unavailable storage fail closed',async()=>{
  for(const entry of [{...seed,rate_day:seed.day},{...seed,rate_day:'2026-11-20'},{...seed,rate_scaled:'0'},{...seed,rate_scaled:'1e7'},{...seed,rate_scaled:'-5'}]){
    const cache=memoryRateCache(new Map([[seed.day,entry]]));
    const result=await summarizeCommissions([original()],'all',{rateCache:cache,ecbFetch:feed()});
    assert.equal(result.state,'rate_unavailable');assert.equal(result.eur_minor,null);assert.equal(cache.writes,0);
  }
  const failed=await summarizeCommissions([original()],'all',{rateCache:{read:async()=>{throw Error('storage');}},ecbFetch:feed()});
  assert.equal(failed.state,'rate_unavailable');assert.equal(failed.eur_minor,null);
});

test('concurrent first insert uses the persisted rate; no guessed or overwritten rate',async()=>{
  const race={read:async()=>[],save:async()=>[{...seed,rate_scaled:'24500000'}]};
  const result=await summarizeCommissions([original()],'all',{rateCache:race,ecbFetch:feed()});
  assert.equal(result.eur_minor,286);
  const race2={read:async()=>[],save:async()=>[{...seed,rate_scaled:'25000000'}]};
  const result2=await summarizeCommissions([original()],'all',{rateCache:race2,ecbFetch:feed()});
  assert.equal(result2.eur_minor,280);
});

test('existing authenticated PROD finance route is the only access to rate storage',async()=>{
  const cache=memoryRateCache(new Map([[seed.day,seed]]));
  const secret='a'.repeat(64);
  const create=(project=PROD_SUPABASE_URL)=>createStatsHandler({
    getEnv:name=>({RENTULO_OFFICE_STATS_SECRET:secret,SUPABASE_URL:project})[name],
    readCommissionRows:async()=>[original()],ecbFetch:offline,rateCache:cache,
    createCounter:()=>async()=>0
  });
  const request=(path,key=secret,method='GET')=>new Request('https://prod.example/office-platform-stats'+path,{method,headers:{'x-rentulo-office-stats-secret':key}});
  const h=create();
  assert.equal((await h(request('?view=commissions&month=all','b'.repeat(64)))).status,401);
  assert.equal((await create('https://test.example')(request('?view=commissions&month=all'))).status,503);
  assert.equal((await h(request('?view=commissions&month=all',secret,'POST'))).status,405);
  assert.equal((await h(request('?view=commissions&month=invalid'))).status,400);
  assert.equal((await h(request('?day=2026-11-28'))).status,200);
  assert.equal(cache.reads,0);assert.equal(cache.writes,0);
  const response=await h(request('?view=commissions&month=all'));
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{source:'rentulo-prod',view:'commissions',month:'all',timezone:'Europe/Prague',...summary});
  assert.equal(cache.reads,1);assert.equal(cache.writes,0);
});

test('SQL only stores the confirmed historical rate and never modifies financial rows',()=>{
  const sql=readFileSync(new URL('../supabase/prod-release-20261203-office-finance/office_commission_ecb_rates_PROD.sql',import.meta.url),'utf8');
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  const writer=source.split('async function saveCommissionRateCache')[1].split('// Closed reservations only')[0];
  assert.match(sql,/enable row level security/i);
  assert.match(sql,/revoke all on table public\.office_commission_ecb_rates from public, anon, authenticated, service_role/i);
  assert.match(sql,/\(date '2026-11-28', date '2026-11-27', 24435000\)/);
  assert.doesNotMatch(sql,/\b(insert into|update|delete from)\s+public\.(payments|reservations|reservation_extensions)\b/i);
  assert.match(writer,/insert into public\.office_commission_ecb_rates/);
  assert.match(writer,/on conflict \(conversion_day\) do nothing/);
  assert.doesNotMatch(writer,/public\.(payments|reservations|reservation_extensions)/);
});

// Postgres.js 3.4.7 infers JSONB for a parameter used directly with ::jsonb
// and applies JSON.stringify again to an already serialized string. Force
// the bound parameter to TEXT; only PostgreSQL casts the text to JSONB.
test('ECB SQL parameters bind serialized JSON as text before casting to JSONB',()=>{
  const source=readFileSync(new URL('../supabase/functions/office-platform-stats/index.ts',import.meta.url),'utf8');
  const read=source.split('async function selectCommissionRateCache')[1].split('async function readCommissionRateCache')[0];
  const save=source.split('async function saveCommissionRateCache')[1].split('// Closed reservations only')[0];
  assert.ok(read.includes('jsonb_array_elements_text(${JSON.stringify(days)}::text::jsonb)'));
  assert.ok(save.includes('jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb)'));
  assert.ok(!read.includes('${JSON.stringify(days)}::jsonb'));
  assert.ok(!save.includes('${JSON.stringify(rows)}::jsonb'));
});
