const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../js/detail-page.js'), 'utf8');
const pricingSource = source.slice(0, source.indexOf('    let currentOffer = null;'));
const calculate = vm.runInNewContext(pricingSource + '\ncalculateRenterBookingPrice;');
for (const [days, daily, rental, fee, total] of [
  [1,100,100,70,170], [1,200,200,70,270], [3,200,600,70,670],
  [1,700,700,70,770], [1,705,705,71,776], [2,500,1000,100,1100],
  [5,1000,5000,500,5500]
]) {
  test(`renter quote: ${days} days at ${daily} CZK`, () => {
    assert.deepEqual({...calculate(days,daily)}, {rental,fee,total});
  });
}
test('renter quote rejects invalid duration and price', () => {
  for (const [days, price] of [[0,100],[-1,100],[1,0],[1,NaN],[1,100.5],[1.5,100]]) {
    assert.equal(calculate(days,price), null);
  }
});
test('booking preview displays the three amounts separately', () => {
  for (const id of ['calcRental','calcFee','calcTotal']) {
    assert.ok(source.includes(`id="${id}"`));
    assert.ok(source.includes(`${id}.textContent = quote ?`));
  }
});
