-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- AlterTable
ALTER TABLE "OldPhone" ADD COLUMN     "finalPurchasePrice" DECIMAL(10,2),
ADD COLUMN     "isPurchased" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pricingMax" DECIMAL(10,2),
ADD COLUMN     "pricingMin" DECIMAL(10,2),
ADD COLUMN     "purchaseStatus" "PurchaseStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "purchasedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "OldPhone_purchaseStatus_idx" ON "OldPhone"("purchaseStatus");

-- CreateIndex
CREATE INDEX "OldPhone_isPurchased_idx" ON "OldPhone"("isPurchased");
