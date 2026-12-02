"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = name => fs.readFileSync(path.join(__dirname, "..", "docs", "sql", name), "utf8").replace(/\r\n/g, "\n");
const before = source("didit_identity_gate_TEST.sql");
const patch = source("didit_reservation_owner_gate_TEST.sql");
const definition = sql => sql.match(/^CREATE OR REPLACE FUNCTION public\.prepare_reservation_insert\(\)[\s\S]*?^\$function\$;/m)[0];

test("owner identity patch preserves the entire existing reservation function except the owner gate", () => {
  const old = definition(before);
  const updated = definition(patch);
  const oldRead = "  select *\n  into v_owner_profile\n  from public.profiles\n  where id = v_offer.owner_id;";
  const newRead = "  select *\n  into v_owner_profile\n  from public.profiles\n  where id = v_offer.owner_id\n  for share;\n\n  if not found\n     or v_owner_profile.account_status is distinct from 'active'\n     or v_owner_profile.is_verified is distinct from true\n     or not exists (\n       select 1 from public.didit_verification_sessions s\n       where s.user_id = v_owner_profile.id and s.provider_status = 'Approved'\n         and s.result_reason = 'eligible' and s.verified_at is not null\n     ) then\n    raise exception using errcode = '42501', message = 'RENTULO_OWNER_IDENTITY_VERIFICATION_REQUIRED';\n  end if;";
  assert.ok(old.includes(oldRead));
  assert.equal(updated, old.replace(oldRead, newRead));
  assert.match(newRead, /for share;/);
  assert.match(newRead, /not found/);
  assert.match(newRead, /v_owner_profile\.account_status is distinct from 'active'/);
  assert.match(newRead, /v_owner_profile\.is_verified is distinct from true/);
  assert.match(newRead, /s\.user_id = v_owner_profile\.id and s\.provider_status = 'Approved'/);
  assert.match(newRead, /s\.result_reason = 'eligible' and s\.verified_at is not null/);
  assert.match(newRead, /errcode = '42501', message = 'RENTULO_OWNER_IDENTITY_VERIFICATION_REQUIRED'/);
  assert.match(updated, /message = 'RENTULO_IDENTITY_VERIFICATION_REQUIRED'/);
});

test("owner gate is TEST-only, checks the installed baseline and leaves data, triggers and grants untouched", () => {
  assert.match(patch, /https:\/\/vspposovhdgvbeukoivh\.supabase\.co/);
  assert.match(patch, /installed function differs from reviewed TEST baseline/);
  assert.match(patch, /existing trigger differs from reviewed TEST baseline/);
  assert.deepEqual([...patch.matchAll(/^CREATE OR REPLACE FUNCTION public\.(\w+)\(/gm)].map(x => x[1]), ["prepare_reservation_insert"]);
  assert.doesNotMatch(patch, /^\s*(create|alter|drop)\s+(table|policy|trigger)\b/im);
  assert.doesNotMatch(patch, /^\s*(grant|revoke|insert into|update public\.|delete from public\.)\b/im);
  assert.match(patch, /commit;\s*$/);
  const oldBody = definition(before).match(/AS \$function\$([\s\S]*?)\$function\$;/)[1];
  assert.equal(patch.match(/\$baseline\$([\s\S]*?)\$baseline\$/)[1], oldBody);
});
