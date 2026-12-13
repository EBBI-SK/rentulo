const {test} = require('node:test');
const assert = require('node:assert/strict');
const {canPrint,build,label} = require('../js/handover-protocol.js');
const r={ownerId:'owner',status:'paid',contactVisibleAfterPayment:true,reservationNumber:'R-000001',offerNumber:'N-000002',offerName:'Vrtačka <script>alert(1)</script>',ownerName:'Jan',renterName:'Petr',startDate:'2026-12-14',endDate:'2026-12-17',pickupTime:'10:30:00',feePayer:'renter',ownerPayout:600,platformFeeAmount:70,totalPrice:670};
test('only the booking owner can print after verified payment and before return',()=>{
  assert.equal(canPrint(r,'owner'),true);
  assert.equal(canPrint({...r,status:'picked_up'},'owner'),true);
  for(const status of ['pending','approved','cancelled','expired','returned','no_show']) assert.equal(canPrint({...r,status},'owner'),false);
  assert.equal(canPrint({...r,contactVisibleAfterPayment:false},'owner'),false);
  assert.equal(canPrint(r,'other'),false);
});
test('protocol is populated and safely escapes user content',()=>{
 const html=build(r,'cs');
 for(const val of ['R-000001','N-000002','Jan','Petr','14.12.2026 10:30','17.12.2026 10:30','&lt;script&gt;','600','670','70','Podpis pronajímatele','Podpis nájemce']) assert.ok(html.includes(val),val);
 assert.ok(!html.includes('<script>'));
 assert.ok(!html.includes('renterEmail'));
});
test('historical owner-paid rental uses its original total without adding a fee',()=>{
 const html=build({...r,feePayer:'owner',totalPrice:600,ownerPayout:530},'cs');
 assert.ok(html.includes('600'));
 assert.ok(!html.includes('530'));
 assert.ok(!html.includes('Servisní poplatek Rentulo'));
});
test('all five languages and print format are provided',()=>{
 assert.equal(new Set(['cs','sk','en','de','pl'].map(label)).size,5);
 for(const lang of ['cs','sk','en','de','pl']) {const html=build(r,lang);assert.ok(html.includes(`lang="${lang}"`));assert.ok(html.includes('size:A4'));assert.ok(html.includes('id="print"'));}
});
