-- TEST first. No additional read/write grants; existing public.offers RLS applies.
-- Run on the TEST Supabase project before releasing the corresponding frontend.
ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS serial_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS accessories jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.offers'::regclass AND conname = 'offers_serial_number_size_check') THEN
    ALTER TABLE public.offers ADD CONSTRAINT offers_serial_number_size_check
      CHECK (char_length(serial_number) <= 120);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.offers'::regclass AND conname = 'offers_accessories_shape_check') THEN
    ALTER TABLE public.offers ADD CONSTRAINT offers_accessories_shape_check CHECK (
      jsonb_typeof(accessories) = 'array'
      AND jsonb_array_length(accessories) <= 8
      AND octet_length(accessories::text) <= 6000
    );
  END IF;
END $$;

COMMENT ON COLUMN public.offers.serial_number IS 'Optional owner-entered item identifier on printable handover documents.';
COMMENT ON COLUMN public.offers.accessories IS 'Optional components (name, quantity, handoverCondition) used in printable handover documents.';
