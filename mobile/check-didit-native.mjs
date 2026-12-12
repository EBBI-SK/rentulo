import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createDiditSessionHandler } from '../supabase/functions/create-didit-session/handler.mjs';

// Synthetic data only. No test in this file sends a network request or real KYC data.
const project = 'https://vspposovhdgvbeukoivh.supabase.co';
const userId = '11111111-1111-4111-8111-111111111111';
const otherUser = '22222222-2222-4222-8222-222222222222';
const workflow = '33333333-3333-4333-8333-333333333333';
const attempt = '44444444-4444-4444-8444-444444444444';
const session = '55555555-5555-4555-8555-555555555555';
const version = 'rentulo-biometric-v1-2026-12-02';
const token = 'mock.native.session-token';
const hosted = 'https://verify.didit.me/session/mock-hosted-token';
const start = {action:'start', consentAccepted:true, consentVersion:version, language:'cs'};
const flags = {consentActive:false, cleanupPending:false, currentConsent:false, manualPending:false};
let passed = 0;
async function test(label, fn) { await fn(); passed++; console.log('PASS: ' + label); }
const json = (body, status=200) => new Response(JSON.stringify(body), {status, headers:{'Content-Type':'application/json'}});
function server(options={}) {
  const calls = [];
  const env = {SUPABASE_URL:project, DIDIT_API_KEY:'sk_test_mock', DIDIT_WORKFLOW_ID:workflow,
    SUPABASE_ANON_KEY:'mock-anon', SUPABASE_SERVICE_ROLE_KEY:'mock-service', ...options.env};
  const handle = createDiditSessionHandler({getEnv:name=>env[name], request:async (url, init={})=>{
    const u = new URL(url); const p = u.pathname; const body = init.body ? JSON.parse(init.body) : null;
    calls.push({p, body, origin:u.origin});
    if(p==='/auth/v1/user') {
      assert.equal(init.headers.Authorization,'Bearer mock-user');
      if(options.authDenied) return json({},401);
      return json({id:userId, role:'authenticated', is_anonymous:false, email_confirmed_at:'2026-12-01T00:00:00Z'});
    }
    if(p==='/rest/v1/profiles') {
      assert.equal(init.headers.Authorization,'Bearer mock-user');
      assert.equal(u.searchParams.get('id'),'eq.'+userId);
      return json([{id:userId, account_status:'active', is_verified:false, stripe_connect_status:'not_started', ...options.profile}]);
    }
    if(p==='/rest/v1/didit_verification_sessions') {
      assert.equal(init.headers.Authorization,'Bearer mock-service');
      assert.equal(u.searchParams.get('user_id'),'eq.'+userId);
      return json(options.evidence || []);
    }
    if(p==='/rest/v1/rpc/didit_test_privacy_status') {
      assert.deepEqual(body,{p_user_id:userId}); return json({...flags,...options.flags});
    }
    if(p==='/rest/v1/rpc/request_didit_test_privacy_action') {
      assert.equal(body.p_user_id,userId); return json(body.p_action==='manual'?'manual_requested':'withdrawn');
    }
    if(p==='/rest/v1/rpc/begin_didit_test_consent') {
      assert.equal(body.p_user_id,userId); assert.equal(body.p_workflow_id,workflow);
      if(!body.p_accepted && !options.existingConsent) return json({error:'CONSENT_REQUIRED'});
      return json({id:attempt, version, language:'cs', origin:options.consentOrigin || body.p_origin,
        given_at:'2026-12-02T00:00:00Z', session_id:options.existingConsent?session:null});
    }
    if(u.origin==='https://verification.didit.me' && p==='/v3/session/') {
      assert.equal(init.headers['x-api-key'],'sk_test_mock'); assert.equal(init.headers['Idempotency-Key'],attempt);
      assert.equal(body.vendor_data,'rentulo-test:'+userId); assert.equal(body.workflow_id,workflow);
      assert.deepEqual(body.biometric_consent,{given_at:'2026-12-02T00:00:00.000Z',text_version:version+'-cs'});
      return json({session_id:session, session_token:token, url:hosted, status:'Not Started',
        vendor_data:'rentulo-test:'+userId, workflow_id:workflow, session_kind:'user', ...options.upstream},201);
    }
    if(p==='/rest/v1/rpc/register_didit_test_session') {
      assert.deepEqual(body,{p_user_id:userId,p_session_id:session,p_workflow_id:workflow,p_consent_id:attempt});
      return json(options.registration||'registered');
    }
    throw new Error('Unexpected mocked request '+p);
  }});
  return {calls, async invoke(body, origin='https://localhost', method='POST', auth=true) {
    const headers={'Content-Type':'application/json'};
    if(origin!==null) headers.Origin=origin;
    if(auth) headers.Authorization='Bearer mock-user';
    const r=await handle(new Request(project+'/functions/v1/create-didit-session',{method,headers,...(method==='POST'?{body:JSON.stringify(body)}:{})}));
    return {status:r.status,headers:r.headers,data:method==='OPTIONS'&&r.status===204?null:await r.json()};
  }};
}

await test('Android preflight allows only the configured local origin',async()=>{
  const s=server(); const r=await s.invoke({},'https://localhost','OPTIONS',false);
  assert.equal(r.status,204); assert.equal(r.headers.get('access-control-allow-origin'),'https://localhost'); assert.equal(s.calls.length,0);
  for(const origin of ['http://localhost','https://localhost:8089','http://192.168.1.2:8089','capacitor://localhost','https://rentulo.com','https://evil.test']) {
    const bad=await s.invoke({action:'status'},origin); assert.equal(bad.status,403); assert.equal(bad.headers.get('access-control-allow-origin'),null);
  }
  assert.equal(s.calls.length,0);
});
await test('Android cannot start without an authenticated confirmed user',async()=>{
  const s=server(); assert.equal((await s.invoke(start,'https://localhost','POST',false)).status,401); assert.equal(s.calls.length,0);
  const denied=server({authDenied:true}); assert.equal((await denied.invoke(start)).status,401); assert.equal(denied.calls.length,1);
});
await test('TEST project and Sandbox key checks are unchanged',async()=>{
  for(const env of [{SUPABASE_URL:'https://prod.supabase.co'},{DIDIT_API_KEY:'sk_live_mock'}]) {
    const s=server({env}); assert.ok([403,503].includes((await s.invoke(start)).status)); assert.equal(s.calls.length,0);
  }
});
await test('Android status is server-owned and never returns a token',async()=>{
  const s=server(); const r=await s.invoke({action:'status',status:'Approved',is_verified:true,user_id:otherUser});
  assert.equal(r.status,200); assert.deepEqual(r.data,{status:'not_started',payoutsReady:false,...flags});
  assert.equal(s.calls.some(c=>c.p==='/v3/session/'),false);
});
await test('Android cannot create a session without consent',async()=>{
  const s=server(); const r=await s.invoke({action:'start'}); assert.equal(r.status,409); assert.equal(r.data.error,'CONSENT_REQUIRED');
  assert.equal(s.calls.some(c=>c.p==='/v3/session/'),false);
});
await test('Android token is returned only after consent and session registration',async()=>{
  const s=server(); const r=await s.invoke({...start,user_id:otherUser,callback:'https://evil.test/'});
  assert.equal(r.status,200); assert.deepEqual(r.data,{session_id:session,session_token:token,status:'Not Started'});
  assert.equal(r.headers.get('cache-control'),'no-store');
  const paths=s.calls.map(c=>c.p); assert.ok(paths.indexOf('/rest/v1/rpc/begin_didit_test_consent')<paths.indexOf('/v3/session/'));
  assert.equal(paths.at(-1),'/rest/v1/rpc/register_didit_test_session');
  assert.equal(s.calls.find(c=>c.p.endsWith('begin_didit_test_consent')).body.p_origin,'https://rentulo.eu');
  assert.equal(s.calls.find(c=>c.p==='/v3/session/').body.callback,'https://rentulo.eu/nastaveni.html?didit=return');
});
await test('The website still receives exactly the original hosted URL response',async()=>{
  for(const origin of ['https://rentulo.eu','https://www.rentulo.eu',null]) {
    const s=server(); const r=await s.invoke(start,origin); assert.equal(r.status,200);
    assert.deepEqual(r.data,{session_id:session,url:hosted,status:'Not Started'});
    assert.equal(s.calls.find(c=>c.p==='/v3/session/').body.callback,(origin||'https://rentulo.eu')+'/nastaveni.html?didit=return');
  }
});
await test('Malformed SDK credentials are rejected before exposing a session',async()=>{
  for(const value of [undefined,'','a b','https://example.test/','x'.repeat(8193)]) {
    const s=server({upstream:{session_token:value}}); const r=await s.invoke(start);
    assert.equal(r.status,502); assert.deepEqual(r.data,{error:'DIDIT_RESPONSE_INVALID'});
    assert.equal(s.calls.some(c=>c.p.endsWith('register_didit_test_session')),false);
  }
});
await test('Denied or conflicting session registration never returns a token',async()=>{
  for(const registration of ['review_pending','account_unavailable','consent_required','session_changed','unexpected']) {
    const s=server({registration}); const r=await s.invoke(start); assert.ok(r.status>=400); assert.equal(r.data.session_token,undefined); assert.equal(r.data.url,undefined);
  }
});
await test('Already verified users cannot start another session',async()=>{
  const s=server({profile:{is_verified:true},evidence:[{provider_status:'Approved',result_reason:'eligible',verified_at:'2026-12-02T00:00:00Z'}]});
  assert.equal((await s.invoke({action:'status'})).data.status,'verified');
  assert.equal((await s.invoke(start)).data.error,'VERIFICATION_NOT_REQUIRED'); assert.equal(s.calls.some(c=>c.p==='/v3/session/'),false);
});
await test('Manual verification and withdrawal still use the same actor-scoped actions',async()=>{
  for(const action of ['manual','withdraw']) {const s=server(); const r=await s.invoke({action,user_id:otherUser});assert.equal(r.status,200);assert.equal(r.data.result,action==='manual'?'manual_requested':'withdrawn');assert.equal(s.calls.some(c=>c.p==='/v3/session/'),false);}
});

// Server-only runs are useful in a clean checkout before mobile/www is built.
if(!process.argv.includes('--server-only')) {
  const mobile=fileURLToPath(new URL('.',import.meta.url));
  const read=name=>readFileSync(join(mobile,name),'utf8');
  assert.equal(JSON.parse(read('capacitor.config.json')).loggingBehavior,'none');
  const settings=read('www/js/identity-settings.js');
  const gateSource=read('www/js/identity-required.js');
  const html=read('www/nastaveni.html');
  const sdk=(options={})=>({isNativePlatform:()=>true,getPlatform:()=>options.platform||'android',Plugins:{RentuloDidit:options.plugin}});
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  function gateHarness(options={}) {
    const stored=new Map(), redirects=[];
    const location=new URL(options.href||'https://localhost/detail.html');location.assign=url=>redirects.push(url);
    const window={location,Capacitor:options.browser?undefined:sdk(options),sessionStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)}};
    const document={documentElement:{hasAttribute:()=>true},addEventListener(){}};
    vm.runInNewContext(gateSource,{window,document,URLSearchParams,RENTULO_DEPLOY_TARGET:options.target||'test',SUPABASE_URL:options.url||project+'/'});
    return {gate:window.rentuloIdentityGate,redirects,stored};
  }
  await test('Android booking gate preserves a user-bound date and pickup-time return',async()=>{
    const h=gateHarness(); assert.ok(h.gate);
    const client={functions:{invoke:async()=>({data:{status:'not_started'}})}};
    assert.equal(await h.gate.check(client),'not_started');
    const context={kind:'booking',offerId:session,from:'2026-12-28',to:'2026-12-31',time:'10:00'};
    assert.equal(h.gate.go(userId,context),true); assert.deepEqual(h.redirects,['/nastaveni.html#identitySettingsSection']);
    const saved=h.gate.readReturn(userId);assert.equal(saved.kind,'booking');
    assert.equal(saved.href,'detail.html?id='+session+'&od=2026-12-28&do=2026-12-31&cas=10%3A00');
    assert.equal(h.gate.readReturn(otherUser),null);
    assert.equal(h.stored.size,0);
  });
  await test('Local browser, wrong project, PROD and iOS cannot enable Android verification',async()=>{
    for(const options of [{browser:true},{href:'http://192.168.1.2:8089/detail.html'},{platform:'ios'},{target:'prod'},{url:'https://prod.supabase.co/'}]) assert.equal(gateHarness(options).gate,undefined);
  });
  function element() {
    const handlers=new Map(),attributes=new Map();
    return {textContent:'',hidden:true,disabled:true,checked:false,dataset:{},classList:{toggle(){}},
      addEventListener:(name,fn)=>handlers.set(name,fn),emit:name=>handlers.get(name)?.({}),
      setAttribute:(name,value)=>attributes.set(name,value),getAttribute:name=>attributes.get(name)||null,
      append(){},getClientRects:()=>[{}],scrollIntoView(){}};
  }
  function settingsHarness(options={}) {
    const events=new Map(),windowEvents=new Map(),timers=new Map(),calls=[],nativeCalls=[],redirects=[];
    const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]));
    elements.get('settingsContent').hidden=false;
    const location=new URL(options.href||'https://localhost/nastaveni.html#identitySettingsSection');location.assign=url=>redirects.push(url);
    let nextTimer=0, state={status:'not_started',payoutsReady:false,...flags,...options.state};
    const plugin={availability:async()=>({available:!options.unavailable,sdkVersion:'4.15.4'}),startVerification:async args=>{nativeCalls.push(JSON.parse(JSON.stringify(args)));return {outcome:options.outcome||'completed',status:'Approved'};}};
    const window={location,Capacitor:options.browser?undefined:sdk({plugin:options.missing?undefined:plugin}),getRentuloLanguage:()=>options.language||'cs',requestAnimationFrame:fn=>fn(),history:{state:null,replaceState(){}},addEventListener:(name,fn)=>windowEvents.set(name,fn),rentuloSupabase:{functions:{invoke:async(name,args)=>{
      assert.equal(name,'create-didit-session');calls.push(JSON.parse(JSON.stringify(args.body)));
      if(args.body.action==='status')return {data:state};
      return {data:{status:'Not Started',session_token:options.badToken?'https://evil.test/':token,url:hosted}};
    }}}};
    const document={hidden:false,documentElement:{hasAttribute:()=>true},getElementById:id=>elements.get(id)||null,addEventListener:(name,fn)=>events.set(name,fn)};
    vm.runInNewContext(settings,{URL,window,document,RENTULO_DEPLOY_TARGET:'test',SUPABASE_URL:project+'/',getCurrentSupabaseUser:async()=>null,
      setTimeout:(fn,delay)=>{const id=++nextTimer;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),MutationObserver:class{observe(){}disconnect(){}}});
    return {elements,calls,nativeCalls,redirects,timers,
      async init(){events.get('DOMContentLoaded')?.();await tick();},async click(){elements.get('identitySettingsButton').emit('click');await tick();},
      async consent(){const box=elements.get('identitySettingsConsent');box.checked=true;box.emit('change');await tick();},
      async poll(){const [id,timer]=timers.entries().next().value;timers.delete(id);timer.fn();await tick();},setState(value){state={...state,...value};}};
  }
  await test('Android shows the existing settings card and requires explicit consent',async()=>{
    const h=settingsHarness();await h.init();assert.equal(h.elements.get('identitySettingsSection').hidden,false);
    assert.equal(h.elements.get('identitySettingsButton').disabled,true);await h.click();assert.equal(h.calls.length,1);assert.equal(h.nativeCalls.length,0);
    await h.consent();assert.equal(h.elements.get('identitySettingsButton').disabled,false);await h.click();
    assert.deepEqual(h.calls.map(x=>x.action),['status','start','status']);assert.deepEqual(h.calls[1],start);
    assert.deepEqual(h.nativeCalls,[{token,language:'cs'}]);assert.deepEqual(h.redirects,[]);
    assert.equal(h.elements.get('identitySettingsStatus').textContent,'Probíhá kontrola');assert.ok(h.timers.size>0);
    h.setState({status:'verified'});await h.poll();assert.equal(h.elements.get('identitySettingsAction').hidden,true);
    assert.equal(h.elements.get('identitySettingsStatus').textContent,'Ověřeno');
  });
  await test('Missing SDK or invalid token cannot redirect or create a false verification',async()=>{
    for(const options of [{missing:true},{unavailable:true},{badToken:true}]){const h=settingsHarness(options);await h.init();await h.consent();await h.click();assert.equal(h.nativeCalls.length,0);assert.deepEqual(h.redirects,[]);assert.notEqual(h.elements.get('identitySettingsStatus').textContent,'Ověřeno');if(!options.badToken)assert.equal(h.calls.some(c=>c.action==='start'),false);}
  });
  await test('Cancellation returns to settings, never marks an account verified',async()=>{
    const h=settingsHarness({outcome:'cancelled'});await h.init();await h.consent();await h.click();assert.equal(h.nativeCalls.length,1);assert.equal(h.elements.get('identitySettingsStatus').textContent,'Neověřeno');assert.deepEqual(h.redirects,[]);assert.equal(h.timers.size,0);
  });
  await test('Non-native preview does not open the identity card',async()=>{const h=settingsHarness({browser:true});await h.init();assert.equal(h.calls.length,0);assert.equal(h.elements.get('identitySettingsSection').hidden,true);});
}
console.log(`PASS: ${passed} Didit Android checks (mocked; no network or personal documents)`);
