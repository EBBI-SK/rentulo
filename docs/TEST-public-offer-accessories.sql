-- TEST ONLY: extend the existing public_offers view with *public* component data.
-- Keep active-only filtering, owner contact privacy and existing RLS unchanged.
-- This is an append-only column on the existing view, not a new view or table.
BEGIN;
DO $check$
DECLARE
  existing_columns text;
  view_options text[];
BEGIN
  IF to_regclass('public.offers') IS NULL OR to_regclass('public.public_offers') IS NULL THEN
    RAISE EXCEPTION 'Missing existing offers or public_offers; stop and inspect schema';
  END IF;

  SELECT string_agg(column_name, ',' ORDER BY ordinal_position)
    INTO existing_columns
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'public_offers';

  IF existing_columns <> 'id,owner_id,name,category,description,city,postal_code,price_per_day,status,photo_url,pickup_mode,created_at,updated_at,offer_number,min_rental_days,subcategory_slug,seo_city_slug' THEN
    RAISE EXCEPTION 'Public offers view differs from reviewed TEST schema; stop, do not overwrite it';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'offers'
      AND column_name = 'accessories' AND udt_name = 'jsonb'
  ) THEN
    RAISE EXCEPTION 'Offer accessories column missing or not jsonb; run reviewed TEST SQL first';
  END IF;

  SELECT reloptions INTO view_options FROM pg_class
   WHERE oid = 'public.public_offers'::regclass AND relkind = 'v';
  IF NOT (COALESCE('security_barrier=true' = ANY(view_options), false)
    AND NOT COALESCE('security_invoker=true' = ANY(view_options), false)) THEN
    RAISE EXCEPTION 'Public offers view security options differ; stop, do not overwrite';
  END IF;
END $check$;

CREATE OR REPLACE VIEW public.public_offers
WITH (security_invoker = false, security_barrier = true) AS
SELECT
  o.id, o.owner_id, o.name, o.category, o.description, o.city,
  o.postal_code, o.price_per_day, o.status, o.photo_url,
  o.pickup_mode, o.created_at, o.updated_at, o.offer_number,
  o.min_rental_days,
  COALESCE(CASE WHEN ov.category = o.category THEN ov.slug END, o.subcategory_slug)
    AS subcategory_slug,
  o.seo_city_slug AS seo_city_slug,
  COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'name', component.value->>'name',
      'quantity', component.value->>'quantity',
      'handoverCondition', component.value->>'handoverCondition'
    ) ORDER BY component.ordinality)
    FROM jsonb_array_elements(o.accessories) WITH ORDINALITY AS component(value, ordinality)
  ), '[]'::jsonb) AS accessories
FROM public.offers o
LEFT JOIN public.seo19b2_subcategory_overrides ov ON ov.offer_id = o.id
WHERE o.status = 'active'::public.offer_status;

REVOKE ALL ON TABLE public.public_offers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.public_offers TO anon, authenticated;
COMMENT ON COLUMN public.public_offers.accessories IS
  'Public list of included components: name, quantity, handover condition only; active offers.';
COMMIT;

-- After successful execution, verify with an existing TEST offer:
-- SELECT id, accessories FROM public.public_offers WHERE id = '16b3017d-13b5-4a39-b617-fd56614d7d6d';
