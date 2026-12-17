const {test} = require('node:test');
const assert = require('node:assert/strict');
const {canPrint,build,label} = require('../js/handover-protocol.js');
const r={ownerId:'owner',status:'paid',contactVisibleAfterPayment:true,reservationNumber:'R-000001',offerNumber:'N-000002',offerName:'Vrtačka <script>alert(1)</script>',ownerName:'Jan',renterName:'Petr Novák',startDate:'2026-12-14',endDate:'2026-12-17',pickupTime:'10:30:00',feePayer:'renter',ownerPayout:600,platformFeeAmount:70,totalPrice:670};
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

test('paid booking retains the original optional handover and return document',()=>{
 const html=build(r,'cs');
 assert.equal(label('cs','paid'),'Předávací protokol');
 assert.ok(html.includes('<h1>Předávací a přebírací protokol</h1>'));
 assert.ok(html.includes('<h2>1. Předání předmětu</h2>'));
 assert.ok(html.includes('<h2>2. Vrácení předmětu</h2>'));
 assert.equal((html.match(/Podpis pronajímatele/g)||[]).length,2);
});
test('picked up booking uses current paid extension totals and a return-only form',()=>{
 const before={...r,startDate:'2026-12-13',endDate:'2026-12-16',pickupTime:'15:00:00',ownerPayout:450,totalPrice:520};
 const after={...before,status:'picked_up',endDate:'2026-12-17',ownerPayout:600,totalPrice:670};
 const html=build(after,'cs');
 assert.equal(label('cs',after.status),'Protokol o vrácení');
 assert.ok(html.includes('<h1>Protokol o vrácení</h1>'));
 assert.ok(html.includes('<h2>Vrácení předmětu</h2>'));
 assert.ok(!html.includes('Předání předmětu</h2>'));
 assert.equal((html.match(/Podpis pronajímatele/g)||[]).length,1);
 assert.equal((html.match(/Podpis nájemce/g)||[]).length,1);
 for(const val of ['13.12.2026 15:00','17.12.2026 15:00','600,00','70,00','670,00','Při prodloužení není nutné protokol znovu podepisovat.','&lt;script&gt;']) assert.ok(html.includes(val),val);
 for(const val of ['16.12.2026 15:00','450,00','520,00','<script>']) assert.ok(!html.includes(val),val);
 assert.equal(before.endDate,'2026-12-16');
 assert.equal(before.totalPrice,520);
});
test('return-only protocol remains localized in all five languages and preserves historical owner-paid pricing',()=>{
 const titles={cs:'Protokol o vrácení',sk:'Protokol o vrátení',en:'Return form',de:'Rückgabeprotokoll',pl:'Protokół zwrotu'};
 for(const [lang,title] of Object.entries(titles)) {
   const html=build({...r,status:'picked_up'},lang);
   assert.equal(label(lang,'picked_up'),title);
   assert.ok(html.includes(`<h1>${title}</h1>`));
   assert.ok(html.includes(`lang="${lang}"`));
   assert.ok(html.includes('size:A4'));
   assert.equal((html.match(/<section>/g)||[]).length,1);
 }
 const html=build({...r,status:'picked_up',feePayer:'owner',totalPrice:600,ownerPayout:530},'cs');
 assert.ok(html.includes('600'));
 assert.ok(!html.includes('530'));
 assert.ok(!html.includes('Servisní poplatek Rentulo'));
});
test('owner page passes current reservation status to the existing protected print action',()=>{
 const fs=require('node:fs');
 const path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../js/offers-page.js'),'utf8');
 assert.ok(source.includes('RentuloHandoverProtocol.label(window.getRentuloLanguage(), reservation.status)'));
 assert.ok(source.includes('RentuloHandoverProtocol.canPrint(reservation, ownerCurrentUser?.id)'));
 assert.ok(source.includes('RentuloHandoverProtocol.open({ ...reservation, offerNumber: reservation.offerNumber || offer?.offerNumber'));
});

test('protocol clearly names the rental item and provides component rows without guessing from offer description',()=>{
 const html=build({...r,offerName:'Aku vrtačka <Bosch>',pickupFullAddress:'Hlavní 5, Brno 60200', serialNumber:'BX-777'},'cs');
 assert.ok(html.includes('class="item-name"'));
 assert.ok(html.includes('Aku vrtačka &lt;Bosch&gt;'));
 assert.ok(html.includes('BX-777'));
 assert.ok(html.includes('Příslušenství a komponenty'));
 assert.ok(html.includes('Stav při předání'));
 assert.ok(html.includes('Stav při vrácení'));
 assert.ok(html.includes('Hlavní 5, Brno 60200'));
 assert.equal((html.match(/<tbody><tr>/g)||[]).length,1);
 assert.equal((html.match(/<td><\/td><td><\/td><td><\/td><td><\/td><\/tr>/g)||[]).length,4);
 const extra=build({...r,accessories:[{name:'Baterie <b>',quantity:'2',handoverCondition:'funkční'}]},'cs');
 assert.ok(extra.includes('Baterie &lt;b&gt;'));
 assert.ok(!extra.includes('Baterie <b>'));
 assert.ok(extra.includes('<td>2</td>'));
});

test('voluntary Czech rental contract automatically uses the protected paid booking snapshot',()=>{
 const {contractBuild,contractLabel,openContract,canPrint,pickupLocation}=require('../js/handover-protocol.js');
 const full={...r,ownerEmail:'owner@example.cz',renterEmail:'renter@example.cz',renterPhone:'+420123456789',pickupFullAddress:'Hlavní 10, Brno',serialNumber:'12345'};
 const html=contractBuild(full);
 for(const val of ['lang="cs"','NÁJEMNÍ SMLOUVA O MOVITÉ VĚCI','R-000001','N-000002','Jan','Petr','owner@example.cz','renter@example.cz','+420123456789','14.12.2026 10:30','17.12.2026 10:30','Hlavní 10, Brno','12345','600,00','70,00','670,00','Tisk / uložit jako PDF','Podpis pronajímatele','Podpis nájemce']) assert.ok(html.includes(val),val);
 assert.ok(html.includes('Vrtačka &lt;script&gt;'));
 assert.ok(!html.includes('<script>'));
 assert.ok(!html.includes('renterId'));
 assert.ok(contractLabel('sk').includes('(CZ)'));
 assert.equal(pickupLocation({...full,pickupFullAddress:''}),'');
 assert.equal(openContract(full,'wrong','cs'),false);
 assert.equal(canPrint(full,'owner'),true);
});

test('historic owner-paid contract does not add a fee to the renter amount and paid extension terms are current',()=>{
 const {contractBuild}=require('../js/handover-protocol.js');
 const old=contractBuild({...r,feePayer:'owner',totalPrice:600,ownerPayout:530,platformFeeAmount:70});
 assert.ok(old.includes('600,00'));
 assert.ok(!old.includes('670,00'));
 assert.ok(!old.includes('530,00'));
 const extended=contractBuild({...r,status:'picked_up',endDate:'2026-12-19',totalPrice:970,ownerPayout:900,platformFeeAmount:70});
 assert.ok(extended.includes('19.12.2026'));
 assert.ok(extended.includes('900,00'));
 assert.ok(!extended.includes('600,00'));
});

test('existing owner page offers both documents beside the protected print actions',()=>{
 const fs=require('node:fs');
 const path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../js/offers-page.js'),'utf8');
 assert.ok(source.includes('data-offers-action="print-rental-contract"'));
 assert.ok(source.includes('RentuloHandoverProtocol.contractLabel(window.getRentuloLanguage())'));
 assert.ok(source.includes('RentuloHandoverProtocol.openContract({ ...reservation, offerNumber:'));
 assert.ok(source.includes('RentuloHandoverProtocol.canPrint(reservation, ownerCurrentUser?.id)'));
 assert.ok(source.includes('pickupFullAddress: row.pickup_full_address'));
 assert.ok(source.includes('renterEmail: row.renter_email'));
});
