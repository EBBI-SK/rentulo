"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const source = name => fs.readFileSync(path.join(root, name), "utf8");
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OWNER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OFFER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const BOOKING = { kind: "booking", offerId: OFFER, from: "2027-01-02", to: "2027-01-04", time: "13:45" };
const KEY = "rentuloIdentityReturnV1";
const REQUIRED = { code: "42501", message: "RENTULO_IDENTITY_VERIFICATION_REQUIRED" };

function el() {
  const events = new Map(), attrs = new Map();
  return { textContent: "", hidden: false, disabled: false, dataset: {}, value: "", children: [],
    classList: { toggle() {}, add() {}, remove() {} }, setAttribute(k,v) { attrs.set(k,v); },
    addEventListener(name,fn) { events.set(name,fn); }, async emit(name) { return events.get(name)?.(); },
    append(...children) { this.children.push(...children); }, insertAdjacentElement(_where, p) { this.panel = p; },
    scrollIntoView() { this.scrolled = true; }, remove() { this.removed = true; }
  };
}
function gateHarness({target="test", host="rentulo.eu", supabaseUrl="https://vspposovhdgvbeukoivh.supabase.co/", unavailableStorage=false, search=""}={}) {
  const data = new Map(), events = new Map(), redirects = [];
  let language = "cs";
  const storage = { getItem: key => data.get(key) || null, setItem(key,value) { if (unavailableStorage) throw new Error("disabled"); data.set(key,value); }, removeItem: key => data.delete(key) };
  const window = { location: { hostname: host, search, assign: href => redirects.push(href) }, sessionStorage: storage, getRentuloLanguage: () => language };
  const document = { createElement: el, addEventListener: (key,fn) => events.set(key,fn) };
  vm.runInNewContext(source("js/identity-required.js"), {window,document,URLSearchParams,Date,RENTULO_DEPLOY_TARGET:target,SUPABASE_URL:supabaseUrl});
  return {gate:window.rentuloIdentityGate,data,redirects,language(value) { language=value;events.get("rentuloLanguageChanged")?.(); }};
}
for (const options of [{target:"prod"},{host:"rentulo.com"},{host:"preview.vercel.app"},{supabaseUrl:"https://wrong.supabase.co"}]) {
  test("identity action gate is disabled outside TEST: " + JSON.stringify(options), () => assert.equal(gateHarness(options).gate,undefined));
}
for (const state of ["verified", "not_started", "unfinished", "review", "failed"]) {
  test("gate reads only authenticated server status: " + state, async () => {
    const {gate}=gateHarness();
    let calls=0;
    assert.equal(await gate.check({functions:{invoke:async (name,args)=>{calls++;assert.equal(name,"create-didit-session");assert.equal(JSON.stringify(args.body),'{"action":"status"}');return {data:{status:state}};}}}),state);
    assert.equal(calls,1);
  });
}
test("unknown, malformed, or unavailable server result is never verified", async () => {
  const {gate}=gateHarness();
  for(const invoke of [async()=>({data:{status:"Approved"}}),async()=>({data:{is_verified:true}}),async()=>({data:{status:"verified"},error:new Error("unavailable")}),async()=>{throw new Error("network");}]) {
    assert.equal(await gate.check({functions:{invoke}}),"unavailable");
  }
});
test("one inline notice switches all five languages and only saves a draft on explicit action",async()=>{
  const h=gateHarness(), anchor=el();let actions=0;
  h.gate.show(anchor,"draft",{identity:"not_started",payouts:"not_started"},()=>{actions++;});
  assert.equal(actions,0);
  const panel=anchor.panel, [title,body,checklist,extra,button]=panel.children;
  assert.match(extra.textContent,/koncept/);
  assert.deepEqual(checklist.children.map(x=>x.dataset.status),["missing","missing"]);
  const labels=[];for(const lang of ["cs","sk","en","de","pl"]){h.language(lang);labels.push(title.textContent+button.textContent+checklist.children.map(x=>x.textContent).join(""));}
  assert.equal(new Set(labels).size,5);
  await button.emit("click");assert.equal(actions,1);
  h.gate.show(anchor,"draft",{identity:"unavailable",payouts:"unavailable"},null);
  assert.equal(panel.removed,true);assert.equal(anchor.panel.children[4].hidden,true);
});
test("only the same account receives a same-origin return link with exact dates and pickup time",()=>{
  const h=gateHarness();assert.equal(h.gate.go(USER,BOOKING),true);
  assert.deepEqual(h.redirects,["/nastaveni.html#identitySettingsSection"]);
  const returned=h.gate.readReturn(USER);
  assert.equal(returned.href,`/nabidka/${OFFER}?od=2027-01-02&do=2027-01-04&cas=13%3A45`);
  assert.equal(returned.kind,"booking");
  assert.equal(h.gate.readReturn(OWNER),null);assert.equal(h.data.has(KEY),false);
});
test("draft return goes to the exact saved listing; arbitrary and expired return routes are rejected",()=>{
  const h=gateHarness();assert.equal(h.gate.go(USER,{kind:"offer",offerId:OFFER}),true);
  assert.equal(h.gate.readReturn(USER).href,`/moje-nabidky.html#offer-${OFFER}`);
  h.data.set(KEY,JSON.stringify({userId:USER,context:{kind:"offer",offerId:"https://evil.test"},expires:Date.now()+10000}));assert.equal(h.gate.readReturn(USER),null);
  h.data.set(KEY,JSON.stringify({userId:USER,context:BOOKING,expires:Date.now()-1}));assert.equal(h.gate.readReturn(USER),null);
  for(const bad of [{...BOOKING,time:"24:00"},{...BOOKING,from:"2027-02-31"},{...BOOKING,to:"2027-01-01"}]) assert.equal(h.gate.go(USER,bad),false);
});
test("storage failure keeps reservation form open but cannot destroy a saved offer",()=>{
  const h=gateHarness({unavailableStorage:true});assert.equal(h.gate.go(USER,BOOKING),false);assert.equal(h.redirects.length,0);
  assert.equal(h.gate.go(USER,{kind:"offer",offerId:OFFER}),true);assert.equal(h.redirects.length,1);
});
test("only valid quarter-hour values are restored",()=>{
  assert.equal(gateHarness({search:"?cas=13%3A45"}).gate.restorePickupTime(),"13:45");
  for(const search of ["?cas=25:00","?cas=13:13","?cas=evil",""]) assert.equal(gateHarness({search}).gate.restorePickupTime(),"");
});

// Exercise the real page actions with a mocked authenticated server/DB boundary.
function pageHarness(file,{state="not_started",payouts="ready",error=null}={}) {
  const calls={writes:[],notices:[],go:[],uploads:0,checks:0};
  const nodes=new Map();const getNode=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
  getNode("publishOfferButton").parentElement=el();
  getNode("startDate").value=BOOKING.from;getNode("endDate").value=BOOKING.to;getNode("pickupTime").value=BOOKING.time;
  const db={ from(table){ return {
    insert(payload){calls.writes.push({table,payload});return{select(){return{async single(){return{data:{id:OFFER},error};}};}};},
    update(payload){calls.writes.push({table,payload});return{eq(){return{error,select(){return{async maybeSingle(){return{data:{id:OFFER,status:payload.status},error};}};}};}};}
  };}};
  const real=gateHarness().gate;
  const gate={...real,clear(){},async check(){calls.checks++;return state;},async checkPublication(){calls.checks++;return {identity:state,payouts};},async publicationAfterDenial(_client,e){return {identity:e.message===REQUIRED.message?"unavailable":state,payouts:e.message===REQUIRED.message?payouts:"unavailable"};},show(_anchor,kind,status,action){calls.notices.push({kind,status,action});},go(userId,context,target){calls.go.push({userId,context,target});return true;},restorePickupTime(){return BOOKING.time;}};
  const window={rentuloIdentityGate:gate,location:{href:"",search:"",hash:""}};
  const ctx=vm.createContext({window,document:{addEventListener(){},getElementById:getNode},sessionStorage:{setItem(){}},getSupabaseClient:()=>db,getCurrentSupabaseUser:async()=>({id:USER}),console:{error(){},warn(){}},URLSearchParams,Date});
  vm.runInContext(source(file),ctx);
  if(file.endsWith("offer-form-page.js")) {
    ctx.validateOfferForm=()=>true;ctx.getPickupAddress=()=>({city:"Praha"});ctx.geocodePickupAddress=async(_db,_address,mustVerify)=>{calls.mustVerify=mustVerify;return{latitude:50,longitude:14};};
    ctx.uploadOfferPhoto=async()=>{calls.uploads++;return{url:"photo-url",path:"photo-path"};};
    ctx.createSupabaseOfferObject=(status,_user,photo,addr,coords)=>({status,photo,addr,coords});
    ctx.removeOfferPhotoFromStorage=async()=>{calls.photoRemoved=true;};ctx.updatePhotoStatus=()=>{};
    vm.runInContext('offerPhotoDataUrl="data:image/jpeg;base64,abc";',ctx);
  }else if(file.endsWith("offers-page.js")) {
    ctx.initializeOwnerOffersPage=async()=>{};ctx.setAccountMessage=()=>{};
    vm.runInContext(`ownerCurrentUser={id:"${USER}"}; ownerOffers=[{id:"${OFFER}",photoUrl:"photo-url",status:"draft"}];`,ctx);
  }
  return {ctx,calls,nodes};
}
for(const state of ["not_started","unfinished","review","failed","unavailable"]){
  test("new listing is not uploaded or published when status is " + state,async()=>{
    const {ctx,calls}=pageHarness("js/offer-form-page.js",{state});await ctx.saveOffer("active");
    assert.equal(calls.uploads,0);assert.equal(calls.writes.length,0);assert.equal(calls.notices[0].status.identity,state);
    assert.equal(typeof calls.notices[0].action,state==="unavailable"?"object":"function");
  });
}
test("explicit verify action saves the complete offer as a normal draft, never active",async()=>{
  const {ctx,calls}=pageHarness("js/offer-form-page.js");await ctx.saveOffer("active");await calls.notices[0].action();
  assert.equal(calls.uploads,1);assert.equal(calls.checks,1);assert.equal(calls.writes[0].payload.status,"draft");assert.equal(calls.writes[0].payload.photo,"photo-url");
  assert.equal(calls.mustVerify,true);assert.equal(calls.writes[0].payload.coords.latitude,50);assert.equal(calls.go[0].context.offerId,OFFER);
});
test("normal drafts need no verification and verified users publish normally",async()=>{
  const draft=pageHarness("js/offer-form-page.js");await draft.ctx.saveOffer("draft");assert.equal(draft.calls.checks,0);assert.equal(draft.calls.writes[0].payload.status,"draft");
  const verified=pageHarness("js/offer-form-page.js",{state:"verified"});await verified.ctx.saveOffer("active");assert.equal(verified.calls.writes[0].payload.status,"active");assert.equal(verified.calls.notices.length,0);
});
test("database denial after a successful UI status check still blocks publication and cleans up uploaded photo",async()=>{
  const {ctx,calls}=pageHarness("js/offer-form-page.js",{state:"verified",error:REQUIRED});await ctx.saveOffer("active");assert.equal(calls.photoRemoved,true);assert.equal(calls.notices[0].kind,"draft");assert.equal(calls.go.length,0);
});
for(const method of ["publishOffer","changeOfferVisibility"]){
  test(method+" checks the same status, and does not change a blocked listing",async()=>{
    const {ctx,calls}=pageHarness("js/offers-page.js",{state:"review"});await ctx[method](OFFER,"active");assert.equal(calls.writes.length,0);assert.equal(calls.notices[0].kind,"offer");await calls.notices[0].action();assert.equal(calls.go[0].context.offerId,OFFER);
    const verified=pageHarness("js/offers-page.js",{state:"verified"});await verified.ctx[method](OFFER,"active");assert.equal(verified.calls.writes[0].payload.status,"active");
    const stale=pageHarness("js/offers-page.js",{state:"verified",error:REQUIRED});await stale.ctx[method](OFFER,"active");assert.equal(stale.calls.notices[0].kind,"offer");
  });
}
test("deactivation is never blocked by identity verification",async()=>{
  const {ctx,calls}=pageHarness("js/offers-page.js");await ctx.changeOfferVisibility(OFFER,"hidden");assert.equal(calls.checks,0);assert.equal(calls.writes[0].payload.status,"hidden");
});
for(const state of ["not_started","unfinished","review","failed","unavailable"]){
  test("new reservation is never inserted when identity status is " + state,async()=>{
    const {ctx,calls}=pageHarness("js/detail-page.js",{state});assert.equal(await ctx.createSupabaseReservation({id:OFFER,ownerId:OWNER},BOOKING.from,BOOKING.to,BOOKING.time),false);
    assert.equal(calls.writes.length,0);assert.equal(calls.notices[0].status,state);
    if(state!=="unavailable"){await calls.notices[0].action();assert.equal(JSON.stringify(calls.go[0].context),JSON.stringify(BOOKING));}
  });
}
test("verified booking preserves dates/time, and a server rejection still prevents success",async()=>{
  const args=[{id:OFFER,ownerId:OWNER},BOOKING.from,BOOKING.to,BOOKING.time];
  const good=pageHarness("js/detail-page.js",{state:"verified"});assert.equal(await good.ctx.createSupabaseReservation(...args),true);
  assert.deepEqual(JSON.parse(JSON.stringify(good.calls.writes[0].payload)),{offer_id:OFFER,start_date:BOOKING.from,end_date:BOOKING.to,pickup_time:BOOKING.time});
  const denied=pageHarness("js/detail-page.js",{state:"verified",error:REQUIRED});assert.equal(await denied.ctx.createSupabaseReservation(...args),false);assert.equal(denied.calls.notices[0].kind,"booking");assert.equal(denied.ctx.window.location.href,"");
});

test("all four pages load the same guarded script before their action handler",()=>{
  for(const [html,script] of [["nabidnout.html","offer-form-page"],["moje-nabidky.html","offers-page"],["detail.html","detail-page"],["nastaveni.html","identity-settings"]]){
    const page=source(html);assert.ok(page.indexOf('src="js/identity-required.js"')>=0);assert.ok(page.indexOf('src="js/identity-required.js"')<page.indexOf(`src="js/${script}.js"`));
  }
  assert.match(source("js/detail-page.js"),/pickupHourInput\.value = hour;\s*pickupMinuteInput\.value = minute;/);
  assert.match(source("js/identity-settings.js"),/readReturn\(user\.id\)/);
});
test("TEST SQL modifies only two existing functions, validates profile protection and preserves all other policies",()=>{
  const sql=source("docs/sql/didit_identity_gate_TEST.sql");
  assert.match(sql,/vault\.decrypted_secrets[\s\S]*https:\/\/vspposovhdgvbeukoivh\.supabase\.co/);
  assert.match(sql,/protect_profile_update differs from reviewed TEST baseline/);
  assert.deepEqual([...sql.matchAll(/^CREATE OR REPLACE FUNCTION public\.(\w+)\(/gm)].map(x=>x[1]),["protect_offer_system_fields","prepare_reservation_insert"]);
  assert.doesNotMatch(sql,/^\s*(create|alter|drop)\s+(table|policy|trigger)\b/im);
  assert.doesNotMatch(sql,/^\s*(grant|revoke)\b/im);
  const functions=[...sql.matchAll(/^CREATE OR REPLACE FUNCTION public\.(\w+)\([\s\S]*?AS \$function\$([\s\S]*?)\$function\$;/gm)];
  const offer=functions[0][2],booking=functions[1][2];
  assert.match(offer,/new\.owner_id := auth\.uid\(\);[\s\S]*new\.status = 'active' and \(tg_op = 'INSERT' or old\.status is distinct from new\.status\)/);
  assert.match(offer,/p\.id = new\.owner_id and p\.account_status = 'active' and p\.is_verified is true\s+for share;/);
  assert.match(booking,/where id = auth\.uid\(\)\s+for share;[\s\S]*v_renter_profile\.is_verified is distinct from true/);
  for(const body of [offer,booking]){
    assert.match(body,/s\.provider_status = 'Approved'\s+and s\.result_reason = 'eligible' and s\.verified_at is not null/);
    assert.match(body,/errcode = '42501', message = 'RENTULO_IDENTITY_VERIFICATION_REQUIRED'/);
  }
  assert.match(booking,/has_offer_reservation_time_conflict/);
  assert.match(booking,/new\.platform_fee_amount := greatest\(/);
  assert.match(booking,/new\.status := 'pending'::public\.reservation_status/);
  assert.match(sql,/commit;\s*$/);
});


const PAYOUT_REQUIRED={code:"42501",message:"RENTULO_PAYOUT_SETUP_REQUIRED"};
function publicationClient(identity,payouts,flags={details_submitted:true,transfers_enabled:true}){
  const calls=[];
  return {calls,functions:{async invoke(name,args){calls.push([name,args.body]);return name==="create-didit-session"?{data:{status:identity}}:{data:{status:payouts,...flags}};}}};
}
for(const [identity,payouts,target] of [["verified","ready",null],["verified","not_started","payouts"],["verified","onboarding","payouts"],["verified","restricted","payouts"],["not_started","ready","identity"],["not_started","not_started","identity"],["review","ready","identity"],["unavailable","ready",null],["verified","unavailable",null],["unavailable","not_started","payouts"]]){
  test(`publication checks trusted Didit and live Stripe state: ${identity}/${payouts}`,async()=>{
    const {gate}=gateHarness(),client=publicationClient(identity,payouts);
    const result=await gate.checkPublication(client);
    assert.equal(result.identity,identity);assert.equal(result.payouts,payouts);
    assert.equal(gate.publicationReady(result),identity==="verified"&&payouts==="ready");
    assert.equal(gate.publicationTarget(result),target);
    assert.deepEqual(client.calls.map(c=>c[0]),["create-didit-session","get-connect-status"]);
  });
}
test("Stripe response must include both trusted flags, failures are not readiness",async()=>{
  const {gate}=gateHarness();
  for(const flags of [{details_submitted:false,transfers_enabled:true},{details_submitted:true,transfers_enabled:false},{}]){
    assert.equal((await gate.checkPublication(publicationClient("verified","ready",flags))).payouts,"unavailable");
  }
  const state=await gate.checkPublication({functions:{invoke:async()=>{throw new Error("offline");}}});
  assert.equal(gate.publicationReady(state),false);assert.equal(gate.publicationTarget(state),null);
  for(const error of [REQUIRED,PAYOUT_REQUIRED]){
    const denied=await gate.publicationAfterDenial(publicationClient("verified","ready"),error);
    assert.equal(gate.publicationReady(denied),false);
  }
});
test("combined notice marks completed and incomplete requirements correctly, no false green on errors",()=>{
  const h=gateHarness(),anchor=el();
  for(const [identity,payouts,expected] of [["verified","not_started",["done","missing"]],["not_started","ready",["missing","done"]],["unavailable","ready",["unknown","done"]]]){
    h.gate.show(anchor,"offer",{identity,payouts},null);
    assert.deepEqual(anchor.panel.children[2].children.map(x=>x.dataset.status),expected);
    assert.match(anchor.panel.children[2].children[1].children[1].children[0].textContent,/Stripe/);
  }
});
test("only offer continuation may navigate directly to payout setup; booking navigation is unchanged",()=>{
  const h=gateHarness();
  assert.equal(h.gate.go(USER,{kind:"offer",offerId:OFFER},"payouts"),true);
  assert.equal(h.redirects[0],"/nastaveni.html#connectSettingsSection");
  assert.equal(h.gate.readReturn(USER).href,`/moje-nabidky.html#offer-${OFFER}`);
  assert.equal(h.gate.go(USER,BOOKING,"payouts"),true);
  assert.equal(h.redirects[1],"/nastaveni.html#identitySettingsSection");
});
for(const payouts of ["not_started","onboarding","restricted","unavailable"]){
  test(`verified owner still cannot publish without ready Stripe: ${payouts}`,async()=>{
    const fresh=pageHarness("js/offer-form-page.js",{state:"verified",payouts});await fresh.ctx.saveOffer("active");
    assert.equal(fresh.calls.writes.length,0);assert.equal(fresh.calls.notices[0].status.payouts,payouts);
    if(payouts!=="unavailable"){
      await fresh.calls.notices[0].action();assert.equal(fresh.calls.writes[0].payload.status,"draft");assert.equal(fresh.calls.go[0].target,"payouts");
    }else assert.equal(fresh.calls.notices[0].action,null);
    for(const action of ["publishOffer","changeOfferVisibility"]){
      const existing=pageHarness("js/offers-page.js",{state:"verified",payouts});await existing.ctx[action](OFFER,"active");assert.equal(existing.calls.writes.length,0);
      if(payouts!=="unavailable"){await existing.calls.notices[0].action();assert.equal(existing.calls.go[0].target,"payouts");}
    }
  });
}
test("both missing: one draft with its photo, then identity first; Stripe-only check never affects renter",async()=>{
  const fresh=pageHarness("js/offer-form-page.js",{state:"not_started",payouts:"not_started"});await fresh.ctx.saveOffer("active");
  assert.equal(fresh.calls.notices.length,1);await fresh.calls.notices[0].action();assert.equal(fresh.calls.writes.length,1);assert.equal(fresh.calls.writes[0].payload.status,"draft");assert.equal(fresh.calls.writes[0].payload.photo,"photo-url");assert.equal(fresh.calls.go[0].target,"identity");
  const renter=pageHarness("js/detail-page.js",{state:"verified",payouts:"not_started"});assert.equal(await renter.ctx.createSupabaseReservation({id:OFFER,ownerId:OWNER},BOOKING.from,BOOKING.to,BOOKING.time),true);
  assert.equal(renter.calls.writes.length,1);
});
test("database payout denial prevents success on all publication paths",async()=>{
  for(const [file,method,args] of [["js/offer-form-page.js","saveOffer",["active"]],["js/offers-page.js","publishOffer",[OFFER]],["js/offers-page.js","changeOfferVisibility",[OFFER,"active"]]]){
    const h=pageHarness(file,{state:"verified",payouts:"ready",error:PAYOUT_REQUIRED});await h.ctx[method](...args);
    assert.equal(h.calls.notices[0].status.payouts,"unavailable");assert.equal(h.calls.go.length,0);
    assert.equal(h.ctx.window.location.href,"");
  }
});
test("payout SQL retains exact reviewed Didit guards, protects initial Stripe binding, and does not change reservations",()=>{
  const sql=source("docs/sql/didit_payout_gate_TEST.sql");
  const baseline=source("docs/sql/didit_identity_gate_TEST.sql");
  const prior=source("docs/sql/didit_sandbox_webhook_TEST.sql");
  const oldOffer=baseline.match(/^CREATE OR REPLACE FUNCTION public\.protect_offer_system_fields\(\)[\s\S]*?AS \$function\$\n([\s\S]*?)\$function\$;/m)[1];
  const oldProfile=prior.match(/^create or replace function public\.protect_profile_update\(\)[\s\S]*?as \$function\$\n([\s\S]*?)\$function\$;/m)[1];
  assert.ok(sql.includes('$baseline$\n'+oldOffer+'$baseline$'));assert.ok(sql.includes('$baseline$\n'+oldProfile+'$baseline$'));
  const funcs=[...sql.matchAll(/^CREATE OR REPLACE FUNCTION public\.(\w+)\([\s\S]*?AS \$function\$\n([\s\S]*?)\$function\$;/gm)];
  assert.deepEqual(funcs.map(x=>x[1]),["protect_offer_system_fields","protect_profile_update"]);
  const offer=funcs[0][2],profile=funcs[1][2];
  assert.match(offer,/new\.status = 'active' and \(tg_op = 'INSERT' or old\.status is distinct from new\.status\)/);
  assert.match(offer,/p\.is_verified is true[\s\S]*?for share;[\s\S]*?RENTULO_IDENTITY_VERIFICATION_REQUIRED/);
  assert.match(offer,/stripe_connected_account_id is not null[\s\S]*?stripe_connect_status = 'ready'[\s\S]*?stripe_connect_details_submitted is true[\s\S]*?stripe_connect_transfers_enabled is true[\s\S]*?stripe_connect_updated_at >= now\(\) - interval '15 minutes'[\s\S]*?RENTULO_PAYOUT_SETUP_REQUIRED/);
  const insert=profile.slice(0,profile.indexOf("if new.id is distinct from old.id"));
  assert.match(insert,/new\.is_verified is distinct from false/);
  for(const name of ["stripe_connected_account_id","stripe_connect_status","stripe_connect_details_submitted","stripe_connect_transfers_enabled","stripe_connect_updated_at"])assert.ok(insert.includes("new."+name));
  assert.match(profile,/delete from public\.didit_verification_sessions where user_id = old\.id/);
  assert.match(sql,/vault\.decrypted_secrets[\s\S]*https:\/\/vspposovhdgvbeukoivh\.supabase\.co/);
  assert.doesNotMatch(sql,/^\s*(create|alter|drop)\s+(table|policy|trigger)\b/im);
  assert.doesNotMatch(sql,/^\s*(grant|revoke)\b/im);assert.match(sql,/commit;\s*$/);
});
