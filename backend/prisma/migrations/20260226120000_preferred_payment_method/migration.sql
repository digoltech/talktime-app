DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PreferredPaymentMethod') THEN
    CREATE TYPE "PreferredPaymentMethod" AS ENUM (
      'CREDIT_CARD',
      'DEBIT_CARD',
      'UPI',
      'CASH',
      'NET_BANKING',
      'EMI',
      'OTHER'
    );
  END IF;
END
$$;

ALTER TABLE "Customer"
ADD COLUMN "preferredPaymentMethod" "PreferredPaymentMethod";
ALTER TABLE "Customer"
ADD COLUMN "preferredPaymentBank" TEXT;

ALTER TABLE "Lead"
ADD COLUMN "preferredPaymentMethod" "PreferredPaymentMethod";
ALTER TABLE "Lead"
ADD COLUMN "preferredPaymentBank" TEXT;

CREATE INDEX "Customer_preferredPaymentMethod_idx" ON "Customer"("preferredPaymentMethod");
CREATE INDEX "Lead_preferredPaymentMethod_idx" ON "Lead"("preferredPaymentMethod");
