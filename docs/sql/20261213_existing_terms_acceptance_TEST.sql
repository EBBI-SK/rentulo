-- TEST ONLY. Existing account acceptance API for Terms 1.1 / Privacy notice 1.0.
-- Additive foundation only. No enforcement, email, UI or PROD changes.
BEGIN;

DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'rentulo_project_url'
      AND btrim(decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co'
  ) THEN
    RAISE EXCEPTION 'TEST project required; PROD forbidden';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class WHERE oid = 'public.gdpr_terms_acceptances'::regclass
      AND relrowsecurity
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.gdpr_terms_acceptances'::regclass
      AND conname = 'gdpr_terms_acceptances_source_check'
      AND pg_get_constraintdef(oid) = 'CHECK ((source = ''auth_signup''::text))'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.gdpr_terms_acceptances'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(oid) = 'UNIQUE (user_id, terms_version, source)'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.gdpr_terms_acceptances'::regclass
      AND tgfoid = 'public.gdpr_prevent_terms_audit_mutation()'::regprocedure
      AND tgenabled IN ('O','A')
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE t.tgrelid = 'auth.users'::regclass
      AND t.tgname = 'trg_gdpr_capture_signup_terms'
      AND t.tgenabled IN ('O','A') AND p.prosecdef
      AND position('NEW.id, ''1.1'', ''1.0''' in p.prosrc) > 0
  ) THEN
    RAISE EXCEPTION 'Unexpected acceptance registry or signup/audit trigger';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) p(priv)
    WHERE has_table_privilege(r.role_name, 'public.gdpr_terms_acceptances', p.priv)
  ) OR EXISTS (
    SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r(role_name)
    CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE']) p(priv)
    WHERE has_any_column_privilege(r.role_name, 'public.gdpr_terms_acceptances', p.priv)
  ) THEN
    RAISE EXCEPTION 'Unexpected direct client access to legal registry';
  END IF;
END;
$preflight$;

-- Keep the existing append-only registry and its original signup source.
ALTER TABLE public.gdpr_terms_acceptances
  DROP CONSTRAINT gdpr_terms_acceptances_source_check,
  ADD CONSTRAINT gdpr_terms_acceptances_source_check
    CHECK (source IN ('auth_signup','account_reacceptance'));

-- This namespace is not to be added to the Data API exposed schemas.
-- No additional table, policy, account or stored personal data is created.
CREATE SCHEMA rentulo_legal_private;
REVOKE ALL ON SCHEMA rentulo_legal_private FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA rentulo_legal_private TO authenticated;

CREATE FUNCTION rentulo_legal_private.current_terms_accepted()
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true'
     OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_user) THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.gdpr_terms_acceptances a
    WHERE a.user_id = v_user AND a.terms_version = '1.1'
      AND a.privacy_version = '1.0'
  );
END;
$function$;

CREATE FUNCTION rentulo_legal_private.accept_current_terms(
  p_terms_version text, p_privacy_version text, p_language text, p_confirmed boolean
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true'
     OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_user) THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_confirmed IS DISTINCT FROM true
     OR p_terms_version IS DISTINCT FROM '1.1'
     OR p_privacy_version IS DISTINCT FROM '1.0'
     OR p_language IS NULL OR p_language NOT IN ('cs','sk','en','de','pl') THEN
    RAISE EXCEPTION 'Explicit acceptance of current legal versions required' USING ERRCODE = '22023';
  END IF;
  -- The browser cannot supply a user id, source, timestamp or stored version.
  -- Do not write a second record for an account already accepted at signup.
  INSERT INTO public.gdpr_terms_acceptances
    (user_id, terms_version, privacy_version, language, accepted_at, source)
  SELECT v_user, '1.1', '1.0', p_language, clock_timestamp(), 'account_reacceptance'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.gdpr_terms_acceptances a
    WHERE a.user_id = v_user AND a.terms_version = '1.1'
      AND a.privacy_version = '1.0'
  )
  ON CONFLICT (user_id, terms_version, source) DO NOTHING;
  RETURN rentulo_legal_private.current_terms_accepted();
END;
$function$;

-- Only invoker wrappers are exposed over public RPC. The privileged bodies
-- above may read/write only the authenticated caller's own acceptance.
CREATE FUNCTION public.rentulo_terms_status()
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT rentulo_legal_private.current_terms_accepted();
$function$;

CREATE FUNCTION public.rentulo_accept_terms(
  p_terms_version text, p_privacy_version text, p_language text, p_confirmed boolean
)
RETURNS boolean
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT rentulo_legal_private.accept_current_terms(
    p_terms_version, p_privacy_version, p_language, p_confirmed
  );
$function$;

REVOKE ALL ON FUNCTION rentulo_legal_private.current_terms_accepted(),
  rentulo_legal_private.accept_current_terms(text,text,text,boolean),
  public.rentulo_terms_status(), public.rentulo_accept_terms(text,text,text,boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION rentulo_legal_private.current_terms_accepted(),
  rentulo_legal_private.accept_current_terms(text,text,text,boolean),
  public.rentulo_terms_status(), public.rentulo_accept_terms(text,text,text,boolean)
  TO authenticated;

COMMENT ON TABLE public.gdpr_terms_acceptances IS
  'Append-only server-timestamped legal acknowledgement at signup or explicit signed-in acceptance. Privacy notice acknowledgement is not consent to GDPR processing. No historical backfill.';

NOTIFY pgrst, 'reload schema';
COMMIT;
