const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { normalize, MAX_ROWS } = require('../js/offer-accessories.js');
const { build, contractBuild } = require('../js/handover-protocol.js');
const fixture = {
  ownerId: 'owner', status: 'paid', contactVisibleAfterPayment: true,
  reservationNumber: 'R-000005', offerNumber: 'N-000005', offerName: 'Aku vrtačka',
  ownerName: 'Jan', renterName: 'Petr', startDate: '2026-12-18',
  endDate: '2026-12-21', pickupTime: '10:30:00',
  feePayer: 'renter', ownerPayout: 450, platformFeeAmount: 70, totalPrice: 520,
  pickupFullAddress: 'Dlouhá 12, Praha, 110 00', serialNumber: 'SN-1234',
  accessories: [{name: 'Akumulátor', quantity: '2', handoverCondition: 'funkční'},
    {name: 'Nabíječka', quantity: '1', handoverCondition: 'bez poškození'}]
};

test('new and edit offer contain identical inline component editor without modal', () => {
  for (const [page, prefix, controller] of [
    ['nabidnout.html', 'tool', 'js/offer-form-page.js'],
    ['edit-nabidka.html', 'edit', 'js/edit-offer.js']
  ]) {
    const source = read(page);
    for (const id of [`${prefix}SerialNumber`, `${prefix}AccessoriesList`, `${prefix}AddAccessory`]) {
      assert.ok(source.includes(`id="${id}"`), `${page} ${id}`);
    }
    assert.ok(source.indexOf('js/offer-accessories.js') < source.indexOf(controller), page);
    assert.ok(source.includes('data-i18n="offer.accessoriesTitle"'));
  }
});

test('offer create and edit serialize the very same metadata columns', () => {
  const create = read('js/offer-form-page.js');
  const edit = read('js/edit-offer.js');
  for (const js of [create, edit]) {
    assert.ok(js.includes('serial_number:'), 'serial_number persisted');
    assert.ok(js.includes('accessories:'), 'accessories persisted');
    assert.ok(js.includes('AccessoriesEditor'), 'shared editor used');
  }
});

test('component normalization limits count and avoids copying unsafe properties', () => {
  assert.equal(MAX_ROWS, 8);
  assert.deepEqual(normalize(null), []);
  const items = Array.from({length: 12}, (_, i) => ({
    name: `Komponent ${i}`, quantity: 1, handoverCondition: 'ok', secret: 'must not copy'
  }));
  const result = normalize(items);
  assert.equal(result.length, 8);
  assert.deepEqual(Object.keys(result[0]), ['name', 'quantity', 'handoverCondition']);
});

test('all five languages contain document signing notice and component fields', () => {
  const source = read('js/i18n.js');
  for (const key of [
    'offer.accessoriesTitle', 'offer.accessoriesHint', 'offer.serialNumber',
    'offer.accessoryName', 'offer.accessoryQuantity', 'offer.accessoryCondition',
    'offer.addAccessory', 'offer.removeAccessory', 'offer.accessoriesInvalid',
    'detail.printableDocumentsNote'
  ]) {
    assert.equal(source.split(`"${key}":`).length - 1, 5, key);
  }
  assert.ok(read('js/detail-page.js').includes('detail.printableDocumentsNote'));
});

test('protocol auto-fills serial, accessory names, amounts, handover condition and address', () => {
  const html = build(fixture, 'cs');
  for (const value of ['R-000005','N-000005','Aku vrtačka','SN-1234','Akumulátor',
    'Nabíječka','funkční','bez poškození','Dlouhá 12, Praha, 110 00',
    '450,00', '70,00', '520,00', 'size:A4']) assert.ok(html.includes(value), value);
});

test('an extension updates print dates without new handover signature', () => {
  const extended = {...fixture, status: 'picked_up', endDate: '2026-12-23',
    ownerPayout: 750, totalPrice: 820};
  const html = build(extended, 'cs');
  const contract = contractBuild(extended);
  for (const text of ['23.12.2026 10:30', '750,00', '820,00']) {
    assert.ok(html.includes(text), text);
    assert.ok(contract.includes(text), text);
  }
  assert.ok(contract.includes('není vyžadován nový osobní podpis'));
});

test('document builders escape all owner-provided component text', () => {
  const html = build({...fixture, accessories: [{name: '<img src=x onerror=alert(1)>', quantity:'2', handoverCondition: '<script>bad</script>'}]},'cs');
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<script>bad</script>'));
});

test('TEST SQL only expands existing offers table and respects its RLS', () => {
  const sql=read('docs/TEST-offer-protocol-components.sql');
  assert.ok(sql.includes('ALTER TABLE public.offers'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS serial_number'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS accessories jsonb'));
  assert.ok(!/disable row level security|grant all|create policy|drop table/i.test(sql));
});


test('public offer detail displays only saved included components and escapes user input', () => {
  const vm = require('node:vm');
  const source = read('js/detail-page.js');
  assert.ok(source.includes('accessories: Array.isArray(row.accessories) ? row.accessories : []'));
  assert.ok(source.includes('${renderPublicAccessories(offer)}'));
  const start = source.indexOf('    function renderPublicAccessories(offer) {');
  const end = source.indexOf('    function getOfferCategory(offer) {', start);
  assert.ok(start !== -1 && end > start);
  const escapeHtml = value => String(value).replace(/[&<>"']/g,
    ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const render = vm.runInNewContext(source.slice(start, end) + ';renderPublicAccessories;', {
    escapeHtml,
    detailTranslate(key) { return key === 'detail.includedTitle' ? 'Co je součástí půjčení' : key; }
  });
  const html = render({ accessories: [
    { name: 'Baterie', quantity: '1', handoverCondition: 'Funkční, bez poškození' },
    { name: '<img src=x onerror=alert(1)>', quantity: 2, handoverCondition: '<script>bad</script>' }
  ] });
  assert.match(html, /Co je součástí půjčení/);
  assert.match(html, /1× Baterie/);
  assert.match(html, /Funkční, bez poškození/);
  assert.match(html, /2× &lt;img/);
  assert.match(html, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<script>bad</script>'));
  assert.equal(render({ accessories: [] }), '');
  assert.equal(render({ accessories: [{name:'',quantity:1}] }), '');
});

test('public offers SQL appends only component fields and keeps protected metadata hidden', () => {
  const sql = read('docs/TEST-public-offer-accessories.sql');
  assert.match(sql, /CREATE OR REPLACE VIEW public\.public_offers/);
  assert.match(sql, /security_invoker = false, security_barrier = true/);
  assert.match(sql, /WHERE o\.status = 'active'/);
  assert.match(sql, /'name', component\.value->>'name'/);
  assert.match(sql, /'quantity', component\.value->>'quantity'/);
  assert.match(sql, /'handoverCondition', component\.value->>'handoverCondition'/);
  assert.ok(!sql.includes("'serial_number',"));
  assert.doesNotMatch(sql, /DROP VIEW|DROP TABLE|GRANT ALL|DISABLE ROW LEVEL SECURITY/);
});

test('paperwork includes complete name or writable space, without printing PIN', () => {
  const fullName = {...fixture, ownerName:'Jan Novák', renterName:'Eva Nováková'};
  for (const html of [build(fullName, 'cs'), contractBuild(fullName)]) {
    assert.ok(html.includes('Eva Nováková'));
  }
  const nickname = {...fixture, renterName:'ebbi'};
  for (const html of [build(nickname, 'cs'), contractBuild(nickname)]) {
    assert.ok(!html.includes('>ebbi<'));
    assert.ok(html.includes('__________________________________'));
    assert.ok(html.includes('R-000005'));
  }
  const withPin = {...fixture, pickupPin:'302313', pin:'302313'};
  for (const html of [build(withPin,'cs'), contractBuild(withPin)]) {
    assert.ok(!html.includes('302313'));
  }
});
