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
  h.gate.show(anchor,"draft","not_started",()=>{actions++;});
  assert.equal(actions,0);
  const panel=anchor.panel, [title,body,button]=panel.children;
  assert.match(body.textContent,/koncept/);
  const labels=[];for(const lang of ["cs","sk","en","de","pl"]){h.language(lang);labels.push(title.textContent+button.textContent);}
  assert.equal(new Set(labels).size,5);
  await button.emit("click");assert.equal(actions,1);
  h.gate.show(anchor,"draft","unavailable",null);
  assert.equal(panel.removed,true);assert.equal(anchor.panel.children[2].hidden,true);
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
function pageHarness(file,{state="not_started",error=null}={}) {
  const calls={writes:[],notices:[],go:[],uploads:0,checks:0};
  const nodes=new Map();const getNode=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
  getNode("publishOfferButton").parentElement=el();
  getNode("startDate").value=BOOKING.from;getNode("endDate").value=BOOKING.to;getNode("pickupTime").value=BOOKING.time;
  const db={ from(table){ return {
    insert(payload){calls.writes.push({table,payload});return{select(){return{async single(){return{data:{id:OFFER},error};}};}};},
    update(payload){calls.writes.push({table,payload});return{eq(){return{error,select(){return{async maybeSingle(){return{data:{id:OFFER,status:payload.status},error};}};}};}};}
  };}};
  const gate={clear(){},async check(){calls.checks++;return state;},isRequiredError(e){return e?.message===REQUIRED.message;},show(_anchor,kind,status,action){calls.notices.push({kind,status,action});},go(userId,context){calls.go.push({userId,context});return true;},restorePickupTime(){return BOOKING.time;}};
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
    assert.equal(calls.uploads,0);assert.equal(calls.writes.length,0);assert.equal(calls.notices[0].status,state);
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
