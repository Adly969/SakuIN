-- ============================================================================
-- MIGRATION 0003: Siklus Kiriman 2x Sebulan (Setengah-Setengah / Semi-Monthly)
-- Non-destruktif dan idempotent.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS second_payday_day integer DEFAULT 15;
