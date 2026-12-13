-- READ ONLY. Rentulo PROD. Verify remaining legal and activity-guard assumptions.
BEGIN READ ONLY;
SELECT
  EXISTS (SELECT 1 FROM vault.decrypted_secrets
    WHERE name='rentulo_project_url' AND btrim(decrypted_secret,'/')='https://tfvgxrdjrpicgtvovehl.supabase.co') AS is_prod,
  EXISTS (SELECT 1 FROM pg_class WHERE oid='public.gdpr_terms_acceptances'::regclass AND relrowsecurity) AS registry_rls,
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gdpr_terms_acceptances'::regclass
    AND conname='gdpr_terms_acceptances_source_check' AND pg_get_constraintdef(oid)='CHECK ((source = ''auth_signup''::text))') AS source_check_matches,
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gdpr_terms_acceptances'::regclass
    AND contype='u' AND pg_get_constraintdef(oid)='UNIQUE (user_id, terms_version, source)') AS unique_check_matches,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.gdpr_terms_acceptances'::regclass
    AND tgfoid='public.gdpr_prevent_terms_audit_mutation()'::regprocedure AND tgenabled IN ('O','A')) AS audit_protected,
  NOT EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p(priv)
    WHERE has_table_privilege(r.role_name,'public.gdpr_terms_acceptances',p.priv))
  AND NOT EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE']) p(priv)
    WHERE has_any_column_privilege(r.role_name,'public.gdpr_terms_acceptances',p.priv)) AS no_direct_client_access,
  (SELECT count(*) FROM pg_trigger t
    JOIN (VALUES
      ('public.offers'::regclass,'trg_platform_offer_activity_guard','public.platform_offer_activity_guard()'::regprocedure,23),
      ('public.reservations'::regclass,'trg_platform_reservation_activity_insert','public.platform_reservation_activity_guard()'::regprocedure,7),
      ('public.reservations'::regclass,'trg_platform_reservation_activity_approve','public.platform_reservation_activity_guard()'::regprocedure,19)
    ) e(relid,name,funcid,trigger_type)
    ON t.tgrelid=e.relid AND t.tgname=e.name AND t.tgfoid=e.funcid AND t.tgtype=e.trigger_type
    WHERE NOT t.tgisinternal AND t.tgenabled IN ('O','A')) AS matched_activity_triggers,
  to_regnamespace('rentulo_legal_private') IS NULL
    AND to_regprocedure('public.rentulo_terms_status()') IS NULL
    AND to_regprocedure('public.rentulo_accept_terms(text,text,text,boolean)') IS NULL AS acceptance_api_not_yet_installed,
  (SELECT count(*) FROM auth.users) AS registered_users;
COMMIT;
