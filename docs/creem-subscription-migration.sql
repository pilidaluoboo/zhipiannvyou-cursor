-- Creem Better Auth plugin persistence (additive)
-- Plugin: @creem_io/better-auth@2.0.4, persistSubscriptions: true
-- Does not drop or rewrite existing user/session/account/verification rows.
--
-- Rollback:
--   ALTER TABLE "user" DROP COLUMN IF EXISTS "creemCustomerId";
--   ALTER TABLE "user" DROP COLUMN IF EXISTS "hadTrial";
--   DROP TABLE IF EXISTS creem_billing_event;
--   DROP TABLE IF EXISTS creem_subscription;

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "creemCustomerId" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "hadTrial" BOOLEAN;

CREATE TABLE IF NOT EXISTS creem_subscription (
  id TEXT PRIMARY KEY NOT NULL,
  "productId" TEXT NOT NULL,
  "referenceId" TEXT NOT NULL,
  "creemCustomerId" TEXT,
  "creemSubscriptionId" TEXT,
  "creemOrderId" TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  "periodStart" TIMESTAMP,
  "periodEnd" TIMESTAMP,
  "cancelAtPeriodEnd" BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS creem_subscription_referenceId_idx
  ON creem_subscription ("referenceId");

CREATE UNIQUE INDEX IF NOT EXISTS creem_subscription_creemSubscriptionId_uidx
  ON creem_subscription ("creemSubscriptionId")
  WHERE "creemSubscriptionId" IS NOT NULL;

-- Audit rows for refund/dispute/rejected product events.
-- Official subscription table does not store these webhook ids.
CREATE TABLE IF NOT EXISTS creem_billing_event (
  id TEXT PRIMARY KEY NOT NULL,
  "eventType" TEXT NOT NULL,
  "referenceId" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
