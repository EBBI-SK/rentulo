// Operational commission overview. Only public reference rates may be persisted.
// The accounting export remains authoritative for manual adjustments and POHODA documents.
const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const DATE = /^20\d{2}-\d{2}-\d{2}$/;
const ECB = 'https://data-api.ecb.europa.eu/service/data/EXR/D.CZK.EUR.SP00.A';
const positiveInteger = n => Number.isSafeInteger(n) && n > 0;
const nonnegativeInteger = n => Number.isSafeInteger(n) && n >= 0;
export const validCommissionMonth = value => value === 'all' || (typeof value === 'string' && MONTH.test(value));
function validDay(day) {
  return typeof day === 'string' && DATE.test(day) && Number.isFinite(Date.parse(day+'T00:00:00Z')) &&
    new Date(day+'T00:00:00Z').toISOString().slice(0,10) === day;
}
function shiftDay(day, offset) {
  const d = new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+offset);
  return d.toISOString().slice(0,10);
}
function asInteger(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  if (!nonnegativeInteger(value)) throw Error('Invalid commission number');
  return value;
}
// CSV parsing mirrors the Office ECB feed parser; no financial/customer data is sent to ECB.
function cells(line) {
  const out=[];let cell='',quoted=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){
      if(quoted && line[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;
    }else if(c===','&&!quoted){out.push(cell);cell='';}else cell+=c;
  }
  if(quoted)throw Error('Invalid ECB response');
  out.push(cell);return out;
}
export async function fetchCommissionRates(first,last,fetcher=globalThis.fetch){
  const start=shiftDay(first,-7),end=shiftDay(last,-1);
  const res=await fetcher(`${ECB}?startPeriod=${start}&endPeriod=${end}&format=csvdata&detail=dataonly`,{
    method:'GET',redirect:'error',headers:{Accept:'text/csv'},signal:AbortSignal.timeout(4000)});
  if(!res.ok)throw Error('ECB unavailable');
  const body=await res.text();
  if(body.length>2_000_000)throw Error('ECB response too large');
  const lines=body.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  const header=cells(lines.shift()||'');
  const di=header.indexOf('TIME_PERIOD'),ri=header.indexOf('OBS_VALUE');
  if(di<0||ri<0)throw Error('ECB data missing');
  const rates=new Map();
  for(const line of lines){
    if(!line.trim())continue;
    const row=cells(line),day=row[di],rate=row[ri];
    if(!validDay(day)||day<start||day>end||!/^\d{1,6}(?:\.\d{1,6})?$/.test(rate||'')||Number(rate)<=0||rates.has(day))throw Error('Invalid ECB rate');
    const [whole,fraction='']=rate.split('.');
    rates.set(day,BigInt(whole)*1_000_000n+BigInt(fraction.padEnd(6,'0')));
  }
  return rates;
}
// Store the selected reference date AND rate for each conversion day, not
// a financial total. In particular, a cached older observation is never
// guessed to be the latest available rate for a new conversion day.
function priorRate(day, rates){
  for(let age=1;age<=7;age++){
    const rateDay=shiftDay(day,-age),rate=rates.get(rateDay);
    if(rate>0n)return {day,rate_day:rateDay,rate_scaled:String(rate)};
  }
  return null;
}
function validatedCache(rows, days){
  if(!Array.isArray(rows))throw Error('Invalid stored ECB rates');
  const requested=new Set(days),resolved=new Map();
  for(const row of rows){
    if(!row||!requested.has(row.day)||resolved.has(row.day)||
      !validDay(row.rate_day)||row.rate_day>=row.day||row.rate_day<shiftDay(row.day,-7)||
      typeof row.rate_scaled!=='string'||!/^[1-9]\d{0,11}$/.test(row.rate_scaled)){
      throw Error('Invalid stored ECB rate');
    }
    resolved.set(row.day,BigInt(row.rate_scaled));
  }
  return resolved;
}
async function resolveCommissionRates(days, fetcher, cache){
  const resolved=cache?validatedCache(await cache.read(days),days):new Map();
  const missing=days.filter(day=>!resolved.has(day));
  if(!missing.length)return resolved;
  const observations=await fetchCommissionRates(missing[0],missing.at(-1),fetcher);
  const selected=missing.map(day=>priorRate(day,observations)).filter(Boolean);
  if(selected.length){
    // Concurrent first reads cannot overwrite a previously selected historical
    // rate. Always use the actual persisted values returned by the writer.
    const stored=cache?await cache.save(selected):selected;
    for(const [day,rate] of validatedCache(stored,selected.map(row=>row.day)))resolved.set(day,rate);
  }
  if(days.some(day=>!resolved.has(day)))throw Error('Prior ECB rate unavailable');
  return resolved;
}
function euroCents(czk, rate){
  return (BigInt(czk)*100n*1_000_000n+rate/2n)/rate;
}
export async function extensionChargeVerified(row,secret,fetcher=globalThis.fetch,signal=AbortSignal.timeout(3000)){
  if(!/^(sk|rk)_live_/.test(secret||'')||!/^ch_[A-Za-z0-9_-]+$/.test(row.charge_id||'')||
    !/^pi_[A-Za-z0-9_-]+$/.test(row.intent_id||'')||!positiveInteger(row.charge_total_minor))return false;
  try{
    const res=await fetcher(`https://api.stripe.com/v1/charges/${encodeURIComponent(row.charge_id)}?expand%5B%5D=refunds`,{
      method:'GET',redirect:'error',headers:{Authorization:`Bearer ${secret}`,Accept:'application/json'},signal});
    if(!res.ok)return false;
    const c=await res.json();
    return c?.object==='charge' && c.id===row.charge_id && c.payment_intent===row.intent_id &&
      c.livemode===true && c.status==='succeeded' && c.paid===true && c.captured===true &&
      c.currency==='czk' && c.amount===row.charge_total_minor && c.amount_captured===row.charge_total_minor &&
      c.amount_refunded===0 && c.refunded===false && c.disputed===false &&
      c.refunds?.object==='list' && c.refunds.has_more===false && Array.isArray(c.refunds.data) && c.refunds.data.length===0;
  }catch{return false;}
}
export async function summarizeCommissions(rows,month,{stripeSecret,stripeFetch=globalThis.fetch,ecbFetch=globalThis.fetch,rateCache}={}){
  if(!validCommissionMonth(month)||!Array.isArray(rows))throw Error('Invalid commission summary input');
  const groups=[],extensions=[];let review=0;
  const seen=new Set(),duplicates=new Set();
  for(const raw of rows){
    const count=asInteger(raw.count);
    if(!positiveInteger(count))throw Error('Invalid group count');
    if(raw.kind==='review'){review+=count;continue;}
    if(!['original','extension'].includes(raw.kind)||!validDay(raw.day)||(month!=='all'&&!raw.day.startsWith(month+'-')))throw Error('Invalid commission group');
    const czk=asInteger(raw.commission_czk);
    if(!positiveInteger(czk))throw Error('Invalid commission');
    if(raw.kind==='original'){groups.push({day:raw.day,czk,count});continue;}
    const row={day:raw.day,czk,count,charge_id:raw.charge_id,intent_id:raw.intent_id,charge_total_minor:asInteger(raw.charge_total_minor)};
    for(const id of [row.charge_id,row.intent_id]){if(seen.has(id)||count!==1)duplicates.add(id);seen.add(id);}
    if(count!==1){review+=count;continue;}
    extensions.push(row);
  }
  // No refund state is persisted for an extension: verify the LIVE charge and
  // expanded refunds. Bound concurrent provider calls and never claim a complete
  // total when the budget is exhausted. No provider mutations or PII output.
  const deadline=AbortSignal.timeout(3000);
  for(let i=0;i<extensions.length;i+=8){
    const batch=extensions.slice(i,i+8);
    if(deadline.aborted){review+=extensions.length-i;break;}
    const checks=await Promise.all(batch.map(row=>
      !duplicates.has(row.charge_id)&&!duplicates.has(row.intent_id)&&extensionChargeVerified(row,stripeSecret,stripeFetch,deadline)));
    for(let j=0;j<batch.length;j++){
      if(checks[j])groups.push(batch[j]);else review++;
    }
  }
  let czk=0n,confirmed=0;
  for(const g of groups){czk+=BigInt(g.czk)*BigInt(g.count)*100n;confirmed+=g.count;}
  if(czk>BigInt(Number.MAX_SAFE_INTEGER)||!nonnegativeInteger(confirmed)||!nonnegativeInteger(review))throw Error('Invalid commission total');
  let eur=0n,state=review?'review':'complete';
  if(groups.length){
    try{
      const days=[...new Set(groups.map(g=>g.day))].sort();
      const rates=await resolveCommissionRates(days,ecbFetch,rateCache);
      for(const g of groups)eur+=euroCents(g.czk,rates.get(g.day))*BigInt(g.count);
      if(eur>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Invalid EUR total');
    }catch{state='rate_unavailable';}
  }
  return {state,eur_minor:state==='rate_unavailable'?null:Number(eur),czk_minor:Number(czk),confirmed_count:confirmed,review_count:review};
}
