-- 0006_marketplace_v2.sql
-- Marketplace v2 upgrades for Madadgaar Lahore:
-- 1. Timed availability pause (`paused_until`) & optional female-safe public avatar on worker_profiles
-- 2. Lahore-calibrated 6 km default starting radius & commission rate setting (0% for Phase 1 launch)
-- 3. Prepaid Provider Credit Wallet ledger (`provider_wallets` + `wallet_transactions`) for Phase 2 monetization
--    (integer whole PKR; supports top-ups, per-hire fee deduction, and automatic pre-start cancellation refunds)
-- Idempotent and non-destructive.

-- 1. Worker profile enhancements (timed snooze + optional public avatar + privacy toggle)
ALTER TABLE worker_profiles
  ADD COLUMN IF NOT EXISTS paused_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT,
  ADD COLUMN IF NOT EXISTS avatar_mime_type TEXT,
  ADD COLUMN IF NOT EXISTS hide_avatar_publicly BOOLEAN NOT NULL DEFAULT false;

-- Relax default starting match radius on new jobs from 3 km to 6 km (Lahore-calibrated)
ALTER TABLE jobs
  ALTER COLUMN match_radius_km SET DEFAULT 6;

-- 2. App settings defaults (only insert if absent; preserve operator overrides)
INSERT INTO app_settings (key, value) VALUES
  ('match_radius_km', '6'),
  ('commission_rate_bps', '0'),
  ('expand_urgent_minutes', '20')
ON CONFLICT (key) DO NOTHING;

-- 3. Prepaid Provider Credit Wallet Ledger (0% commission during Phase 1; SBP-escrow-free model)
CREATE TABLE IF NOT EXISTS provider_wallets (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance_pkr INTEGER NOT NULL DEFAULT 0 CHECK (balance_pkr >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_pkr  INTEGER NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('topup', 'hire_fee', 'hire_refund', 'promo_credit', 'admin_adjustment')),
  booking_id  UUID REFERENCES bookings(id),
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_transactions_user_idx
  ON wallet_transactions (user_id, created_at DESC);
