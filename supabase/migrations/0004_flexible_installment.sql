ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_installment_amount bigint;
