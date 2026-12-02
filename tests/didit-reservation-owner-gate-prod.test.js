"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "..", "supabase", "prod-release-20261202-didit");
const read = name => fs.readFileSync(path.join(dir, name), "utf8").replace(/\r\n/g, "\n");
const before = read("didit_identity_PROD.sql");
const patch = read("didit_reservation_owner_gate_PROD.sql");
const definition = sql => sql.match(/^create or replace function public\.prepare_reservation_insert\(\)[\s\S]*?^\$function\$;/im)[0];
const oldRead = "  select *\n  into v_owner_profile\n  from public.profiles\n  where id = v_offer.owner_id;";
const newRead = "  select *\n  into v_owner_profile\n  from public.profiles\n  where id = v_offer.owner_id\n  for share;\n\n  if not found\n     or v_owner_profile.account_status is distinct from 'active'\n     or v_owner_profile.is_verified is distinct from true\n     or not exists (\n       select 1 from public.didit_verification_sessions s\n       where s.user_id = v_owner_profile.id and s.provider_status = 'Approved'\n         and s.result_reason = 'eligible' and s.verified_at is not null\n     ) then\n    raise exception using errcode = '42501', message = 'RENTULO_OWNER_IDENTITY_VERIFICATION_REQUIRED';\n  end if;";

test("PROD owner gate preserves the installed function except for the verified owner check", () => {
  const old = definition(before);
  const updated = definition(patch);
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

test("PROD-only patch preserves the reviewed baseline, trigger, data and grants", () => {
  assert.match(patch, /https:\/\/tfvgxrdjrpicgtvovehl\.supabase\.co/);
  assert.doesNotMatch(patch, /vspposovhdgvbeukoivh/);
  assert.match(patch, /installed function differs from reviewed PROD baseline/);
  assert.match(patch, /existing trigger differs from reviewed PROD baseline/);
  assert.deepEqual([...patch.matchAll(/^create or replace function public\.(\w+)\(/gim)].map(x => x[1]), ["prepare_reservation_insert"]);
  assert.doesNotMatch(patch, /^\s*(create|alter|drop)\s+(table|policy|trigger)\b/im);
  assert.doesNotMatch(patch, /^\s*(grant|revoke|insert into|update public\.|delete from public\.)\b/im);
  assert.match(patch, /commit;\s*$/);
  const oldBody = definition(before).match(/as \$function\$([\s\S]*?)\$function\$;/i)[1];
  assert.equal(patch.match(/\$baseline\$([\s\S]*?)\$baseline\$/)[1], oldBody);
});
