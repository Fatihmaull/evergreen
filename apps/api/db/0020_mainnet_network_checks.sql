-- 0020_mainnet_network_checks.sql  (fase B3a, docs/ops/mainnet-b3.md)
--
-- Lets the database hold mainnet autopilot rows. Fatih, 2026-12-11: "kalau sudah aman maka
-- boleh lanjut ke production dan mainnet". Four CHECKs pinned `network = 'testnet'` "until
-- DoD-2" (PH2-E5-02); DoD-2 passed 2026-12-08. The `network_name` domain still allows only
-- 'testnet' and 'mainnet'.
--
-- THIS TURNS NOTHING ON. The API still refuses autopilot and Extend now on mainnet until
-- AUTOPILOT_NETWORKS lists it (B3b), and the scheduler has no mainnet money path until B3c.
--
--   watch_items_check1                    autopilot only on testnet  -> any network_name
--                                          (the other autopilot conditions are unchanged)
--   jobs_network_check                    testnet only               -> dropped (the domain stays)
--   entry_ttl_facts_network_check         testnet only               -> testnet or mainnet
--   allowance_expiry_facts_network_check  testnet only               -> testnet or mainnet
--
-- Order: dev, staging, then a Neon snapshot and production (docs/ops/neon-migrations.md).
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f apps/api/db/0020_mainnet_network_checks.sql
--
-- Idempotent: DROP ... IF EXISTS, then ADD under a new name; the ledger INSERT upserts.

ALTER TABLE watch_items DROP CONSTRAINT IF EXISTS watch_items_check1;
ALTER TABLE watch_items DROP CONSTRAINT IF EXISTS watch_items_autopilot_check;
ALTER TABLE watch_items ADD CONSTRAINT watch_items_autopilot_check CHECK (NOT autopilot_enabled OR (
  payer_account IS NOT NULL AND payer_network = network
  AND threshold_ledgers > 0 AND extend_to_ledgers > threshold_ledgers
  AND budget_per_job_max IS NOT NULL AND budget_per_30d_max IS NOT NULL));

ALTER TABLE jobs DROP CONSTRAINT IF EXISTS jobs_network_check;

ALTER TABLE entry_ttl_facts DROP CONSTRAINT IF EXISTS entry_ttl_facts_network_check;
ALTER TABLE entry_ttl_facts ADD CONSTRAINT entry_ttl_facts_network_check
  CHECK (network IN ('testnet', 'mainnet'));

ALTER TABLE allowance_expiry_facts DROP CONSTRAINT IF EXISTS allowance_expiry_facts_network_check;
ALTER TABLE allowance_expiry_facts ADD CONSTRAINT allowance_expiry_facts_network_check
  CHECK (network IN ('testnet', 'mainnet'));

-- Ledger line (PH2-E2-07). Same statement as 0013, this file's name.
INSERT INTO schema_migrations (filename, source)
VALUES ('0020_mainnet_network_checks.sql', 'applied')
ON CONFLICT (filename) DO UPDATE
  SET last_applied_at = now(),
      apply_count     = schema_migrations.apply_count + 1;
