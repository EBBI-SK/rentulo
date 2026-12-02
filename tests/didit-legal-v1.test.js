"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(root,f),"utf8");
const source = read("js/i18n.js");
const context = vm.createContext({window:{},document:{documentElement:{lang:"cs"},addEventListener(){}}});
vm.runInContext(source,context);
const t = context.window.rentuloTranslate;
const langs = ["cs","sk","en","de","pl"];
const mapping = {
  "obchodni-podminky.html": [
    "terms.section2.identity",
    "terms.section2.identityReview",
    "terms.section4.verification",
    "terms.section5.verification",
    "terms.section6.item2"
  ],
  "ochrana-osobnich-udaju.html": [
    "privacy.s2identity",
    "privacy.s4identity",
    "privacy.s6didit",
    "privacy.s10identity",
    "privacy.s11identity",
    "privacy.s12identity"
  ],
  "jak-to-funguje.html": [
    "how.ownerStep3Title",
    "how.ownerStep3Text",
    "how.renterStep3Text"
  ],
  "registrace.html": [
    "registration.identityNotice"
  ],
  "nastaveni.html": [
    "settings.identityPrivacyNote",
    "settings.identityPrivacyLink",
    "settings.identityAlternative"
  ]
};
for (const [file,keys] of Object.entries(mapping)) {
  test(`${file}: complete localized identity disclosures and Czech fallbacks`,()=>{
    const page=read(file);
    for (const key of keys) {
      assert.equal(source.split(`"${key}":`).length-1,5,key);
      assert.equal(new Set(langs.map(l=>t(key,l))).size,5,key);
      assert.ok(page.includes(`data-i18n="${key}"`),key);
      assert.ok(page.includes(t(key,"cs").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")),key);
    }
  });
}
test("biometric consent is not included in registration acceptance; settings link to privacy and contact",()=>{
  assert.match(read("nastaveni.html"),/ochrana-osobnich-udaju\.html#overeni-totoznosti/);
  assert.match(read("ochrana-osobnich-udaju.html"),/id="overeni-totoznosti"/);
  assert.match(read("nastaveni.html"),/mailto:policy@rentulo\.com/);
  assert.doesNotMatch(read("js/registration-page.js"),/biometric_consent\s*:/);
  for (const l of langs) {
    assert.match(t("privacy.s4identity",l),/9/);
    assert.match(t("terms.section2.identityReview",l),/policy@rentulo\.com/);
    assert.match(t("terms.section4.verification",l),/Stripe/);
    assert.match(t("how.renterStep3Text",l),/Stripe/);
  }
});
