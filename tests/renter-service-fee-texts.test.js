"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const languages = ["cs", "sk", "en", "de", "pl"];
const context = vm.createContext({ window: {}, document: { documentElement: { lang: "cs" }, addEventListener() {} } });
vm.runInContext(read("js/i18n.js"), context);
const t = context.window.rentuloTranslate;
const oldTerms = JSON.parse(read("docs/legal/terms-1.0.json")).translations;
const permitted = new Set(["terms.eyebrow", "terms.warning", "terms.section6.item1", "terms.section8.item1", "terms.section8.item5", "terms.section15.item3"]);
for (const lang of languages) {
  test(`V1.1 ${lang}: terms, fee, optional protocol and unchanged legal clauses`, () => {
    assert.match(t("terms.warning", lang), /1\.1/);
    assert.match(t("privacy.warning", lang), /1\.0/);
    assert.match(t("registration.termsVersionNote", lang), /1\.1.*1\.0/);
    assert.match(t("terms.section6.item1", lang), /10\s*%/);
    assert.match(t("terms.section6.item1", lang), /70/);
    assert.match(t("how.renterStep2Text", lang), /200.*270/);
    assert.ok(t("terms.section8.item1", lang).startsWith(oldTerms[lang]["terms.section8.item1"]));
    assert.match(t("terms.section8.item1", lang), /PIN/);
    for (const [key, value] of Object.entries(oldTerms[lang])) {
      if (!permitted.has(key)) assert.equal(t(key, lang), value, `${lang}/${key}`);
    }
  });
}
test("Czech static fallbacks match translations", () => {
  for (const [file, keys] of [
    ["jak-to-funguje.html", ["how.ownerStep2Text", "how.ownerStep5Text", "how.renterStep2Text", "how.renterStep6Text"]],
    ["obchodni-podminky.html", [...permitted]],
    ["registrace.html", ["registration.termsVersionNote"]]
  ]) for (const key of keys) assert.ok(read(file).includes(t(key, "cs")), key);
});
test("signup PROD review SQL records terms 1.1 and privacy 1.0, project-guarded and nonretroactive", () => {
  const sql = read("supabase/prod-release-20261213-renter-fee/02_release_PROD_REVIEW_ONLY.sql");
  const signup = sql.match(/CREATE OR REPLACE FUNCTION public\.gdpr_capture_signup_terms\(\)[\s\S]*?\$function\$;/)?.[0];
  assert.ok(signup, "reviewed PROD signup definition must be present");
  assert.match(sql, /https:\/\/tfvgxrdjrpicgtvovehl\.supabase\.co/);
  assert.match(sql, /Legal version: PROD project only/);
  assert.match(sql, /DRAFT ONLY: Rentulo PROD release is not approved/);
  assert.match(sql, /ROLLBACK;\s*$/);
  assert.match(signup, /'terms_version' IS DISTINCT FROM '1\.1'/);
  assert.match(signup, /'privacy_notice_version' IS DISTINCT FROM '1\.0'/);
  assert.match(signup, /NEW\.id, '1\.1', '1\.0'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.gdpr_capture_signup_terms\(\)/);
  assert.doesNotMatch(sql, /\b(?:UPDATE|DELETE|TRUNCATE)\s+(?:FROM\s+)?(?:public\.gdpr_terms_acceptances|auth\.users)\b/i);
  assert.match(read("js/registration-page.js"), /terms_version:\s*"1\.1"/);
  assert.match(read("js/registration-page.js"), /privacy_notice_version:\s*"1\.0"/);
});

function feeSnapshot(row) {
  const source = read("js/navigation.js");
  const start = source.indexOf("function navReservationFeeSnapshot(");
  const end = source.indexOf("function navGetReservationsData()", start);
  const c = vm.createContext({row});
  vm.runInContext(source.slice(start,end),c);
  return vm.runInContext("navReservationFeeSnapshot(row)",c);
}
test("legacy safe RPC can distinguish new and historical snapshots without inventing amounts", () => {
  const base = {days:1, price_per_day:200, platform_fee_amount:70};
  const next = {...base, total_price:270, owner_payout:200};
  const prior = {...base, total_price:200, owner_payout:130};
  assert.equal(feeSnapshot(next).fee_payer,"renter");
  assert.equal(feeSnapshot(prior).fee_payer,"owner");
  assert.equal(next.fee_payer,undefined);
  assert.equal(feeSnapshot({...next, owner_payout:130}).fee_payer,undefined);
  assert.equal(feeSnapshot({...next, days:null}).fee_payer,undefined);
  assert.equal(feeSnapshot({...next, fee_payer:"renter"}).fee_payer,"renter");
  assert.equal(feeSnapshot({...prior, fee_payer:"owner"}).fee_payer,"owner");
});

test("payment confirmation shows the saved rental and fee before Stripe for the new model only", () => {
  const page = read("js/reservations-page.js");
  const start = page.indexOf("function getReservationPaymentFeeParts(");
  const end = page.indexOf("function openReservationPaymentModal(", start);
  const helper = vm.runInNewContext(page.slice(start, end) + "\ngetReservationPaymentFeeParts");
  const r = {feePayer:"renter",ownerPayout:200,platformFeeAmount:70};
  const parts = helper(r,270);
  assert.equal(parts.rental,200);
  assert.equal(parts.fee,70);
  assert.equal(helper(r,200),null);
  assert.equal(helper({...r,feePayer:"owner"},270),null);
  assert.match(page,/openReservationPaymentModal\(getSafeReservationTotalPrice\(reservationToPay\), reservationToPay\)/);
  assert.match(page,/elements\.breakdown\.textContent/);
  assert.match(read("moje-rezervace.html"),/id="reservationPaymentModalBreakdown" hidden/);
  assert.doesNotMatch(read("moje-rezervace.html"),/Potvrdit testovací platbu/);
});
