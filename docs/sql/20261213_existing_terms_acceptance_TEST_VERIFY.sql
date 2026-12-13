-- TEST ONLY. Exercise the RPC with existing TEST accounts in a transaction.
-- Every simulated acceptance is rolled back; no new account or booking.
BEGIN;
DO $setup$
DECLARE v_user uuid; v_count bigint; v_old_count bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'rentulo_project_url'
      AND btrim(decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co'
  ) THEN RAISE EXCEPTION 'TEST project required'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p(priv)
    WHERE has_table_privilege(r.role_name, 'public.gdpr_terms_acceptances', p.priv)
  ) OR EXISTS (
    SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE']) p(priv)
    WHERE has_any_column_privilege(r.role_name, 'public.gdpr_terms_acceptances', p.priv)
  ) OR has_function_privilege('anon','public.rentulo_terms_status()','EXECUTE')
    OR has_function_privilege('anon','public.rentulo_accept_terms(text,text,text,boolean)','EXECUTE')
    OR has_schema_privilege('anon','rentulo_legal_private','USAGE')
    OR NOT has_function_privilege('authenticated','public.rentulo_terms_status()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.rentulo_accept_terms(text,text,text,boolean)','EXECUTE')
  THEN RAISE EXCEPTION 'Acceptance access grants are incorrect'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.gdpr_terms_acceptances'::regclass AND relrowsecurity)
    OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.gdpr_terms_acceptances'::regclass AND tgfoid = 'public.gdpr_prevent_terms_audit_mutation()'::regprocedure AND tgenabled IN ('O','A'))
    OR EXISTS (SELECT 1 FROM pg_proc WHERE oid IN ('public.rentulo_terms_status()'::regprocedure,'public.rentulo_accept_terms(text,text,text,boolean)'::regprocedure) AND prosecdef)
  THEN RAISE EXCEPTION 'Acceptance security invariants failed'; END IF;
  SELECT u.id INTO v_user FROM auth.users u
  WHERE NOT EXISTS (
    SELECT 1 FROM public.gdpr_terms_acceptances a WHERE a.user_id = u.id AND a.terms_version = '1.1'
  ) ORDER BY u.created_at, u.id LIMIT 1;
  IF v_user IS NULL THEN RAISE EXCEPTION 'No existing TEST account without 1.1 available for rollback test'; END IF;
  SELECT count(*) INTO v_count FROM public.gdpr_terms_acceptances;
  SELECT count(*) INTO v_old_count FROM public.gdpr_terms_acceptances WHERE terms_version <> '1.1';
  PERFORM set_config('rentulo.qa_user', v_user::text, true);
  PERFORM set_config('rentulo.qa_count', v_count::text, true);
  PERFORM set_config('rentulo.qa_old_count', v_old_count::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',v_user,'role','authenticated','is_anonymous',false)::text, true);
END;
$setup$;
SET LOCAL ROLE authenticated;
DO $exercise$
BEGIN
  IF auth.uid() IS DISTINCT FROM current_setting('rentulo.qa_user')::uuid THEN
    RAISE EXCEPTION 'TEST auth context not established';
  END IF;
  IF public.rentulo_terms_status() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Account without 1.1 incorrectly accepted';
  END IF;
  BEGIN
    PERFORM public.rentulo_accept_terms('1.0','1.0','cs',true);
    RAISE EXCEPTION 'Old version accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.rentulo_accept_terms('1.1','1.0','cs',false);
    RAISE EXCEPTION 'Missing explicit confirmation accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.rentulo_accept_terms('1.1','1.1','cs',true);
    RAISE EXCEPTION 'Incorrect privacy version accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.rentulo_accept_terms('1.1','1.0','xx',true);
    RAISE EXCEPTION 'Unsupported language accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  IF public.rentulo_terms_status() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Rejected requests wrote acceptance';
  END IF;
  IF public.rentulo_accept_terms('1.1','1.0','cs',true) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Valid acceptance failed';
  END IF;
  IF public.rentulo_terms_status() IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Acceptance not visible';
  END IF;
  IF public.rentulo_accept_terms('1.1','1.0','sk',true) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Idempotent repeat failed';
  END IF;
END;
$exercise$;
RESET ROLE;
DO $assert$
BEGIN
  IF (SELECT count(*) FROM public.gdpr_terms_acceptances) <> current_setting('rentulo.qa_count')::bigint + 1
    OR (SELECT count(*) FROM public.gdpr_terms_acceptances WHERE terms_version <> '1.1') <> current_setting('rentulo.qa_old_count')::bigint
    OR (SELECT count(*) FROM public.gdpr_terms_acceptances
        WHERE user_id = current_setting('rentulo.qa_user')::uuid
          AND terms_version = '1.1' AND privacy_version = '1.0'
          AND source = 'account_reacceptance' AND language = 'cs') <> 1
  THEN RAISE EXCEPTION 'Unexpected audit write or duplicate'; END IF;
  RAISE NOTICE 'PASS: access, old version, confirmation, language, acceptance, idempotency, historical rows; rolling back';
END;
$assert$;
ROLLBACK;
SELECT 'PASS - simulated acceptance rolled back' AS test_result,
  count(*) FILTER (WHERE terms_version = '1.1') AS existing_terms_1_1,
  count(*) FILTER (WHERE source = 'account_reacceptance') AS existing_reacceptances
FROM public.gdpr_terms_acceptances;
