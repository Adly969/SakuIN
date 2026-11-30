-- ============================================================================
-- MIGRATION 0002: Penanda Rekening / E-Wallet Tempat Nabung (`is_savings`)
-- Non-destruktif dan idempotent.
-- ============================================================================

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS is_savings boolean NOT NULL DEFAULT false;
