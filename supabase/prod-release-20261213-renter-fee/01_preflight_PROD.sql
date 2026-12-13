-- READ ONLY. Rentulo PROD. No personal details or secret values are returned.
BEGIN READ ONLY;
WITH reservation_stats AS (
  SELECT count(*) AS total,
    count(*) FILTER (WHERE status::text IN ('pending','approved','paid','picked_up')) AS active,
    count(*) FILTER (WHERE total_price IS DISTINCT FROM days::bigint*price_per_day
      OR total_price IS DISTINCT FROM platform_fee_amount+owner_payout) AS invalid_legacy_split
  FROM public.reservations
), extension_stats AS (
  SELECT count(*) AS total,
    count(*) FILTER (WHERE status::text IN ('pending','approved')) AS open,
    count(*) FILTER (WHERE amount_total IS DISTINCT FROM additional_days::bigint*price_per_day
      OR amount_total IS DISTINCT FROM platform_fee_amount+owner_payout) AS invalid_legacy_split
  FROM public.reservation_extensions
), legal_stats AS (
  SELECT count(*) AS historical_acceptances,
    count(*) FILTER (WHERE terms_version='1.0') AS terms_1_0,
    count(*) FILTER (WHERE terms_version='1.1') AS terms_1_1
  FROM public.gdpr_terms_acceptances
), column_stats AS (
  SELECT count(*) AS existing_fee_payer_columns
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name IN ('reservations','reservation_extensions')
    AND column_name='fee_payer'
), constraint_stats AS (
  SELECT coalesce(jsonb_object_agg(c.conname,pg_get_constraintdef(c.oid)), '{}'::jsonb) AS current_constraints
  FROM pg_constraint c
  WHERE (c.conrelid='public.reservations'::regclass AND c.conname='reservations_total_price_consistency_check')
     OR (c.conrelid='public.reservation_extensions'::regclass AND c.conname='reservation_extensions_check3')
)
SELECT
  EXISTS(SELECT 1 FROM vault.decrypted_secrets s WHERE s.name='rentulo_project_url'
    AND btrim(s.decrypted_secret,'/')='https://tfvgxrdjrpicgtvovehl.supabase.co') AS is_prod,
  (SELECT to_jsonb(r) FROM reservation_stats r) AS reservations,
  (SELECT to_jsonb(e) FROM extension_stats e) AS extensions,
  (SELECT to_jsonb(l) FROM legal_stats l) AS acceptances,
  (SELECT count(*) FROM auth.users) AS registered_users,
  (SELECT existing_fee_payer_columns FROM column_stats) AS existing_fee_payer_columns,
  (SELECT current_constraints FROM constraint_stats) AS current_constraints,
  EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='auth.users'::regclass
    AND t.tgname='trg_gdpr_capture_signup_terms' AND t.tgenabled='O') AS signup_trigger_active,
  EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.reservations'::regclass
    AND t.tgname='trg_queue_reservation_notification_on_status' AND t.tgenabled='O'
    AND t.tgfoid='public.queue_reservation_transition_notifications()'::regprocedure) AS notification_trigger_active;
COMMIT;
