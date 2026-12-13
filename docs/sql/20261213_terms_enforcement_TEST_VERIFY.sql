-- TEST ONLY. Verify the actual installed guards on isolated temporary rows.
-- Uses existing accepted/unaccepted TEST accounts, no new users or audit writes.
-- These fixtures intentionally test ONLY these two guards, not the full booking flow.
BEGIN;
DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'rentulo_project_url'
      AND btrim(decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co'
  ) THEN RAISE EXCEPTION 'TEST project required; PROD forbidden'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_offer_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = 'dd207bad0af222f79099e5a3396ba52f')
  OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_reservation_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = '678d73e191a5fc6f4e81f1b9242dd3b9')
  THEN RAISE EXCEPTION 'Unexpected activity guard definition; stop and inspect'; END IF;
  IF (SELECT count(*) FROM pg_trigger t
    JOIN (VALUES
      ('public.offers'::regclass, 'trg_platform_offer_activity_guard', 'public.platform_offer_activity_guard()'::regprocedure, 23),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_insert', 'public.platform_reservation_activity_guard()'::regprocedure, 7),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_approve', 'public.platform_reservation_activity_guard()'::regprocedure, 19)
    ) AS e(relid, name, funcid, trigger_type)
    ON t.tgrelid=e.relid AND t.tgname=e.name AND t.tgfoid=e.funcid AND t.tgtype=e.trigger_type
    WHERE NOT t.tgisinternal AND t.tgenabled IN ('O','A')) <> 3
  THEN RAISE EXCEPTION 'Unexpected activity triggers'; END IF;
END;
$preflight$;

CREATE TEMP TABLE rentulo_qa_offers AS
  SELECT id, owner_id, status, name, description, price_per_day FROM public.offers WITH NO DATA;
CREATE TEMP TABLE rentulo_qa_reservations AS
  SELECT id, owner_id, renter_id, status, fee_payer FROM public.reservations WITH NO DATA;

DO $exercise$
DECLARE
  v_yes uuid;
  v_no uuid;
  v_offer_off uuid := gen_random_uuid();
  v_offer_on uuid := gen_random_uuid();
  v_offer_yes uuid := gen_random_uuid();
  v_new_owner_no uuid := gen_random_uuid();
  v_new_renter_no uuid := gen_random_uuid();
  v_new_yes uuid := gen_random_uuid();
  v_legacy uuid := gen_random_uuid();
  v_return uuid := gen_random_uuid();
  v_paid uuid := gen_random_uuid();
  v_cancel uuid := gen_random_uuid();
  v_case record;
  v_message text;
  v_rows bigint;
BEGIN
  SELECT u.id INTO v_yes FROM auth.users u
  WHERE EXISTS (SELECT 1 FROM public.gdpr_terms_acceptances a WHERE a.user_id=u.id AND a.terms_version='1.1' AND a.privacy_version='1.0')
    AND NOT EXISTS (SELECT 1 FROM public.platform_user_blocks b WHERE b.user_id=u.id AND b.is_blocked)
  ORDER BY u.id LIMIT 1;
  SELECT u.id INTO v_no FROM auth.users u
  WHERE NOT EXISTS (SELECT 1 FROM public.gdpr_terms_acceptances a WHERE a.user_id=u.id AND a.terms_version='1.1' AND a.privacy_version='1.0')
    AND NOT EXISTS (SELECT 1 FROM public.platform_user_blocks b WHERE b.user_id=u.id AND b.is_blocked)
  ORDER BY u.id LIMIT 1;
  IF v_yes IS NULL OR v_no IS NULL THEN
    RAISE EXCEPTION 'Need one accepted and one not-yet-accepted, unrestricted existing TEST account';
  END IF;

  -- Fixture setup precedes the installation of triggers on the temporary tables.
  INSERT INTO pg_temp.rentulo_qa_offers (id,owner_id,status,name,description,price_per_day)
  VALUES (v_offer_off,v_no,'deleted','QA','QA',150),
         (v_offer_on,v_no,'active','QA','QA',150),
         (v_offer_yes,v_yes,'deleted','QA','QA',150);
  INSERT INTO pg_temp.rentulo_qa_reservations (id,owner_id,renter_id,status,fee_payer)
  VALUES (v_new_owner_no,v_no,v_yes,'pending','renter'),
         (v_new_renter_no,v_yes,v_no,'pending','renter'),
         (v_new_yes,v_yes,v_yes,'pending','renter'),
         (v_legacy,v_no,v_yes,'pending','owner'),
         (v_return,v_yes,v_no,'picked_up','renter'),
         (v_paid,v_no,v_yes,'paid','renter'),
         (v_cancel,v_no,v_yes,'pending','renter');
  -- v_new_yes deliberately uses one accepted ID for both fields in this
  -- isolated guard test; the real self-reservation guard is not under test.
  CREATE TRIGGER qa_offer_guard BEFORE INSERT OR UPDATE ON pg_temp.rentulo_qa_offers
    FOR EACH ROW EXECUTE FUNCTION public.platform_offer_activity_guard();
  CREATE TRIGGER qa_reservation_insert_guard BEFORE INSERT ON pg_temp.rentulo_qa_reservations
    FOR EACH ROW EXECUTE FUNCTION public.platform_reservation_activity_guard();
  CREATE TRIGGER qa_reservation_approve_guard BEFORE UPDATE OF status ON pg_temp.rentulo_qa_reservations
    FOR EACH ROW EXECUTE FUNCTION public.platform_reservation_activity_guard();

  FOR v_case IN SELECT * FROM (VALUES
    ('offer insert without acceptance', format('INSERT INTO pg_temp.rentulo_qa_offers (id,owner_id,status) VALUES (gen_random_uuid(),%L,''active'')',v_no), true),
    ('offer reactivation without acceptance', format('UPDATE pg_temp.rentulo_qa_offers SET status=''active'' WHERE id=%L',v_offer_off), true),
    ('request without renter acceptance', format('INSERT INTO pg_temp.rentulo_qa_reservations (id,owner_id,renter_id,status,fee_payer) VALUES (gen_random_uuid(),%L,%L,''pending'',''renter'')',v_yes,v_no), true),
    ('approval without owner acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''approved'' WHERE id=%L',v_new_owner_no), true),
    ('approval without renter acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''approved'' WHERE id=%L',v_new_renter_no), true),
    ('offer insert after acceptance', format('INSERT INTO pg_temp.rentulo_qa_offers (id,owner_id,status) VALUES (gen_random_uuid(),%L,''active'')',v_yes), false),
    ('offer reactivation after acceptance', format('UPDATE pg_temp.rentulo_qa_offers SET status=''active'' WHERE id=%L',v_offer_yes), false),
    ('request by accepted renter', format('INSERT INTO pg_temp.rentulo_qa_reservations (id,owner_id,renter_id,status,fee_payer) VALUES (gen_random_uuid(),%L,%L,''pending'',''renter'')',v_no,v_yes), false),
    ('approval with acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''approved'' WHERE id=%L',v_new_yes), false),
    ('legacy approval unchanged', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''approved'' WHERE id=%L',v_legacy), false),
    ('return without acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''returned'' WHERE id=%L',v_return), false),
    ('pickup without acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''picked_up'' WHERE id=%L',v_paid), false),
    ('cancellation without acceptance', format('UPDATE pg_temp.rentulo_qa_reservations SET status=''cancelled'' WHERE id=%L',v_cancel), false),
    ('offer deletion without acceptance', format('UPDATE pg_temp.rentulo_qa_offers SET status=''deleted'' WHERE id=%L',v_offer_on), false)
  ) AS t(test_name,command,should_block)
  LOOP
    BEGIN
      EXECUTE v_case.command;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_case.should_block THEN RAISE EXCEPTION 'Expected rejection: %',v_case.test_name; END IF;
      IF v_rows <> 1 THEN RAISE EXCEPTION 'Expected one temporary row: %',v_case.test_name; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
      IF NOT v_case.should_block OR v_message <> 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' THEN RAISE; END IF;
    END;
    RAISE NOTICE 'PASS: %',v_case.test_name;
  END LOOP;
END;
$exercise$;
ROLLBACK;
SELECT 'PASS - 14 activity guard checks; temporary fixtures rolled back' AS test_result;
