import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
const read = name => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
const original = read('../js/detail-page.js');
const source = read('www/js/detail-page.js');
const html = read('www/detail.html');
const css = read('ui/detail.css');
assert.match(html, /class="mobile-detail-heading"/);
assert.equal(html.split('id="detailBackLink"').length, 2);
assert.ok(!read('../detail.html').includes('mobile-detail-heading'));
assert.equal(read('www/css/mobile-detail.css'), css);
// Check the original booking logic, validation, identity check, RPC and write path
// byte-for-byte, not just for the presence of a button.
for (const [first, next] of [
  ['getDetailSearchDates','showCanonicalOfferUrl'], ['getOfferLoginReturnTo','updateOfferBrowserMetadata'],
  ['hasReservationDateConflict','renderDetail'], ['showBookingIdentityRequirement','createSupabaseReservation'],
  ['createSupabaseReservation','setupBookingForm'], ['setupBookingForm','initializeDetailPage']
]) {
  const slice = s => s.slice(s.indexOf('function '+first+'('),s.indexOf('function '+next+'('));
  assert.ok(slice(original).length>0,first); assert.equal(slice(source),slice(original),first);
}
const bookingControls = s => s.slice(s.indexOf('<div class="booking-box">'),s.indexOf('    async function hasReservationDateConflict'));
assert.equal(bookingControls(source),bookingControls(original),'Original booking form and price calculation markup');
// The mobile picker delegates to the original form, rather than recalculating prices.
assert.match(source, /setupBookingForm\(offer\);\s*setupMobileBookingDates\(\);/);
assert.equal(source.split('function setupMobileBookingDates()').length, 2);
assert.doesNotMatch(original, /setupMobileBookingDates|mobile-booking-calendar/);
assert.match(source, /input\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/);
assert.match(source, /key < min/);
assert.match(css, /input\[data-mobile-calendar-source\]\[hidden\]/);
assert.match(css, /mobile-calendar-grid[^\n]*repeat\(7,minmax\(0,1fr\)\)/);

const elements = { detailContent:{innerHTML:''}, mobileDetailHeading:{textContent:''}, ownerRatingBadge:{textContent:''} };
const events = {};
let user = null, language='cs', formSetup=0;
const tomorrow = new Date(Date.now()+86400000*2).toISOString().slice(0,10);
const end = new Date(Date.now()+86400000*5).toISOString().slice(0,10);
const id='16b3017d-13b5-4a39-b617-fd56614d7d6d';
const location={search:`?id=${id}&od=${tomorrow}&do=${end}`,pathname:'/detail.html'};
const document={getElementById:id=>elements[id]||null,querySelector:()=>null,querySelectorAll:()=>[],documentElement:{},addEventListener(key,fn){(events[key]??=[]).push(fn)}};
const window={getRentuloLanguage:()=>language,location,rentuloTranslate:key=>key};
const context=createContext({document,window,console,URLSearchParams,Intl,Date,Number,Array,Map,Set,
 navGetVerifiedUser:async()=>user, getSupabaseClient:()=>({from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{average_rating:5,rating_count:1},error:null})})})});
runInContext(read('../js/offer-utils.js'),context);
runInContext(read('../js/utils.js').match(/function escapeHtml\(value\) \{[\s\S]*?\n\}/)[0],context);
runInContext(source,context);
context.recordFormSetup=()=>formSetup++;
runInContext('setupBookingForm = recordFormSetup; ensurePickupTimeControlStyles = () => {};',context);
const fixture={id,name:'Vrtačka <img src=x>',category:'Stavba',city:'Praha <script>',description:'Test <script>',price:150,minRentalDays:3,ownerId:'owner',offerNumber:'N-000005',status:'active',photoUrl:'https://example.invalid/photo.webp'};
context.offer=fixture;
const render=async()=>{await runInContext('renderDetail(offer)',context);return elements.detailContent.innerHTML};
let result=await render();
const order=['mobile-detail-overview','mobile-detail-name-price','mobile-detail-city','min-rental-notice','mobile-detail-booking','mobile-detail-date-preview','mobile-detail-information','description-section'];
for(let i=1;i<order.length;i++) assert.ok(result.indexOf(order[i-1])>=0 && result.indexOf(order[i-1])<result.indexOf(order[i]),order[i]);
assert.equal(result.match(/class="price"/g)?.length,1);
assert.match(result,/Orientační cena<\/span><span class="mobile-detail-breakdown">3 dny × 150 Kč<\/span><\/div><strong>450 Kč<\/strong>/);
assert.match(result,/Přihlásit se a pokračovat/);
assert.match(result,/Vrtačka &lt;img src=x&gt;/);
assert.match(result,/Praha &lt;script&gt;/);
assert.match(result,/Test &lt;script&gt;/);
assert.doesNotMatch(result,/<script>|<img src=x>/);
const login=result.match(/href="(prihlaseni\.html\?returnTo=[^"]+)"/)[1];
const returnTo=new URLSearchParams(login.split('?')[1]).get('returnTo');
assert.equal(new URLSearchParams(returnTo.split('?')[1]).get('od'),tomorrow);
assert.equal(new URLSearchParams(returnTo.split('?')[1]).get('do'),end);
for (const [lang, heading] of Object.entries({cs:'Detail nabídky',sk:'Detail ponuky',en:'Listing details',de:'Angebotsdetails',pl:'Szczegóły oferty'})) {
  language=lang;events.DOMContentLoaded[0]();assert.equal(elements.mobileDetailHeading.textContent,heading);
  for(const key of ['heading','login','dates','estimate','check']) assert.ok(runInContext(`mobileDetailText(${JSON.stringify(key)})`,context).length>0);
  const localized = await render();
  const expectedDuration = {cs:'3 dny',sk:'3 dni',en:'3 days',de:'3 Tage',pl:'3 dni'}[lang];
  assert.ok(localized.includes(`class="mobile-detail-breakdown">${expectedDuration} × 150 Kč</span>`),lang);
  assert.match(localized,/<strong>450 Kč<\/strong>/);
}
language='cs';
// Singular, plural and non-integer daily rates use the original price formatter and same duration.
const dayAfter = new Date(Date.now()+86400000*3).toISOString().slice(0,10);
location.search=`?id=${id}&od=${tomorrow}&do=${dayAfter}`;
context.offer={...fixture,minRentalDays:1,price:125.5};
result=await render();assert.match(result,/1 den × 125,5 Kč<\/span><\/div><strong>125,5 Kč/);
location.search=`?id=${id}&od=${tomorrow}&do=${end}`;
result=await render();assert.match(result,/3 dny × 125,5 Kč<\/span><\/div><strong>376,5 Kč/);
context.offer=fixture;
location.search=`?id=${id}&od=${tomorrow}&do=${tomorrow}`;assert.doesNotMatch(await render(),/mobile-detail-date-preview/);
const tooShort = new Date(Date.now()+86400000*4).toISOString().slice(0,10);
location.search=`?id=${id}&od=${tomorrow}&do=${tooShort}`;assert.doesNotMatch(await render(),/mobile-detail-date-preview/);
location.search=`?id=${id}&od=2000-01-01&do=2000-01-04`;assert.doesNotMatch(await render(),/mobile-detail-date-preview/);
location.search=`?id=${id}&od=${tomorrow}&do=${end}`;
context.offer={...fixture,status:'draft'};assert.doesNotMatch(await render(),/mobile-detail-date-preview/);context.offer=fixture;
user={id:'owner'};result=await render();assert.match(result,/href="moje-nabidky.html"/);assert.doesNotMatch(result,/mobile-detail-date-preview|id="rentButton"/);
user={id:'renter'};result=await render();assert.equal(formSetup,1);
for(const id of ['startDate','endDate','pickupTime','pickupHour','pickupMinute','bookingTimeHelp','bookingDateHelp','calcDays','calcTotal','rentButton','detailAvailabilityPanel']) assert.equal(result.split(`id="${id}"`).length,2,id);
assert.match(result,/id="rentButton" type="button" disabled/);
assert.doesNotMatch(result,/mobile-detail-date-preview/);
context.offer={...fixture,status:'draft'};result=await render();assert.match(result,/class="availability-box unavailable"/);assert.doesNotMatch(result,/id="rentButton"/);assert.equal(formSetup,1);
console.log('PASS: app-only detail layout, one price, guest date estimate and localized day/rate breakdown, owner and renter states, escaped data, five-language labels; original form, availability, identity gate and reservation write unchanged (simulated data).');
