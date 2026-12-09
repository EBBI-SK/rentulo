import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const read = name => readFileSync(join(mobile, 'www', name), 'utf8');
const source = read('js/navigation.js');
const render = source.slice(source.indexOf('function navRenderAppAccount('), source.indexOf('function renderSharedNavigation('));
const title = {textContent:''};
let language='cs';
const context = {document:{getElementById:()=>title,title:''},navGetLanguage:()=>language,navEscapeHtml:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;'),navTranslate:(key,fallback)=>fallback,navProfileText:key=>key,navMobileProfileSummary:()=>'<div>profile</div>',navLanguageControl:()=>'<button>language</button>'};
for (const [lang, heading] of Object.entries({cs:'Můj účet',sk:'Môj účet',en:'My account',de:'Mein Konto',pl:'Moje konto'})) {
  language=lang;
  const guest=runInNewContext(render+'\nnavRenderAppAccount(null)',context);
  assert.equal(title.textContent,heading);
  assert.match(guest,/href="prihlaseni\.html"/);
  assert.ok(!guest.includes("returnTo="), "Ordinary login must return to the homepage");
  assert.match(guest,/registrace.html/);
  assert.ok(!guest.includes('data-nav-logout'));
  assert.ok(!guest.includes('nastaveni.html'));
  const signedIn=runInNewContext(render+'\nnavRenderAppAccount({id:"test"})',context);
  assert.match(signedIn,/data-nav-logout="true"/);
  for (const hash of ['profileForm','identitySettingsSection','connectSettingsSection','notificationSettingsSection','passwordForm','accountCancellationSection']) {
    assert.ok(signedIn.includes('nastaveni.html#'+hash),hash);
    assert.ok(read('nastaveni.html').includes('id="'+hash+'"'),hash);
  }
  for (const link of ['jak-to-funguje.html','kontakt.html','zkusenosti.html','kontakt.html#nahlaseni-obsahu','obchodni-podminky.html','ochrana-osobnich-udaju.html']) {
    assert.ok(guest.includes(`href="${link}"`));
    assert.ok(signedIn.includes(`href="${link}"`));
  }
}
// Confirm the additional login/recovery return route is still same-origin allowlisted.
for (const [name, begin, end, fn] of [['login-page.js','function loginGetSafeReturnTo()', 'function loginUpdateRecoveryLink()', 'loginGetSafeReturnTo'], ['password-recovery-page.js','function getSafeReturnTo()', 'function getLoginUrl()', 'getSafeReturnTo']]) {
  const js=read('js/'+name);
  const code=js.slice(js.indexOf(begin),js.indexOf(end));
  for (const [returnTo,expected] of [['',''],['index.html',''],['nabidnout.html','nabidnout.html'],['moje-rezervace.html','moje-rezervace.html'],['detail.html?id=11111111-2222-4333-8444-555555555555','detail.html?id=11111111-2222-4333-8444-555555555555'],['ucet-mobile.html','ucet-mobile.html'],['https://evil.invalid/ucet-mobile.html',''],['ucet-mobile.html?anything=bad','ucet-mobile.html']]) {
    const c={URL,URLSearchParams,window:{location:{origin:'https://test.invalid',search:'?returnTo='+encodeURIComponent(returnTo)}}};
    const actual = runInNewContext(code+'\n'+fn+'()',c);
    assert.equal(actual,expected);
    if (!returnTo) assert.equal(actual || 'index.html', 'index.html');
  }
}
console.log('PASS: account hub guest/signed-in links, all settings and legal destinations, five languages, allowlisted login/recovery return');
// A successful PIN in the owner screen must perform a full same-origin reload;
// merely assigning a hash would skip initializeOwnerHandoff on that page.
const pickup=read('js/pickup-security.js');
const pinCode=pickup.slice(pickup.indexOf('  async function resolveHomePin()'),pickup.indexOf('  function showExpiredRenterPin('));
const reservationId='11111111-2222-4333-8444-555555555555';
let calls=[]; let verify=true;
const e={form:{dataset:{}},input:{value:'123456',isConnected:true,focus(){}},feedback:{textContent:''},submit:{},overlay:{hidden:false}};
const pinContext={getHomePinElements:()=>e,text:key=>key,encodeURIComponent,invoke:async(name,body)=>{calls.push(['invoke',name,body.pin]);return verify?{ok:true,data:{status:'verified',reservation_id:reservationId}}:{ok:false,data:{code:'invalid_pin',attempts_remaining:2}}},getCurrentSupabaseUser:async()=>({id:'owner'}),storeOwnerHandoff:(id,pin,owner)=>{calls.push(['stored',id,pin,owner]);return true;},document:{documentElement:{dataset:{rentuloMobilePage:'moje-nabidky.html'}}},window:{history:{state:{},replaceState:(_state,_title,url)=>calls.push(['url',url])},location:{reload:()=>calls.push(['reload']),assign:url=>calls.push(['assign',url])}}};
await runInNewContext(pinCode+'\nresolveHomePin()',pinContext);
assert.deepEqual(calls.map(c=>c[0]),['invoke','stored','url','reload']);
assert.equal(calls[2][1],'moje-nabidky.html#handoff-'+reservationId);
assert.ok(!calls[2][1].includes('123456'));
verify=false;calls=[];e.input.value='123456';await runInNewContext(pinCode+'\nresolveHomePin()',pinContext);assert.equal(calls.length,1);assert.equal(e.input.value,'');
assert.match(pickup,/const checked = await invoke\("resolve-pickup-pin", \{ pin: session.pin \}\)/);
console.log('PASS: simulated PIN handoff full reload, no PIN in URL, rejected PIN stays in modal, original server recheck retained');
