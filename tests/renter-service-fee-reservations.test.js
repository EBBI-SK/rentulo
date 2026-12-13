const {test} = require('node:test');
const assert = require('node:assert/strict');
const {isRenterFee, attachPaidExtensions} = require('../js/reservation-extension-ui.js');
const base = {id:'r',days:1,pricePerDay:500,platformFeeAmount:70,totalPrice:570,ownerPayout:500};
test('new and historical snapshots are distinguished without recomputing prices',()=>{
  assert.equal(isRenterFee(base),true);
  assert.equal(isRenterFee({...base,totalPrice:500,ownerPayout:430}),false);
  assert.equal(isRenterFee({...base,feePayer:'owner'}),false);
});
test('new booking and paid extension aggregate stored values only',()=>{
  const [r] = attachPaidExtensions([{...base}],[{reservation_id:'r',status:'paid',additional_days:1,amount_total:530,platform_fee_amount:30,owner_payout:500},{reservation_id:'r',status:'pending',additional_days:1,amount_total:550,platform_fee_amount:50,owner_payout:500}]);
  assert.deepEqual([r.feePayer,r.days,r.totalPrice,r.platformFeeAmount,r.ownerPayout],['renter',2,1100,100,1000]);
});
test('legacy extension preserves owner-paid split',()=>{
  const [r] = attachPaidExtensions([{...base,totalPrice:500,ownerPayout:430}],[{reservation_id:'r',status:'paid',additional_days:1,amount_total:500,platform_fee_amount:30,owner_payout:470}]);
  assert.deepEqual([r.feePayer,r.totalPrice,r.platformFeeAmount,r.ownerPayout],['owner',1000,100,900]);
});
