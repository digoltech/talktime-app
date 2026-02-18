/*
  Warnings:

  - The values [COMPLETED] on the enum `PurchaseStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to alter the column `originalPrice` on the `DiscountRequest` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to alter the column `requestedPrice` on the `DiscountRequest` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.
  - You are about to alter the column `modifiedPrice` on the `DiscountRequest` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "PurchaseStatus_new" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "OldPhone" ALTER COLUMN "purchaseStatus" DROP DEFAULT;
ALTER TABLE "OldPhone" ALTER COLUMN "purchaseStatus" TYPE "PurchaseStatus_new" USING ("purchaseStatus"::text::"PurchaseStatus_new");
ALTER TYPE "PurchaseStatus" RENAME TO "PurchaseStatus_old";
ALTER TYPE "PurchaseStatus_new" RENAME TO "PurchaseStatus";
DROP TYPE "PurchaseStatus_old";
ALTER TABLE "OldPhone" ALTER COLUMN "purchaseStatus" SET DEFAULT 'PENDING';
COMMIT;

-- DropIndex
DROP INDEX "DiscountRequest_employeeId_idx";

-- DropIndex
DROP INDEX "DiscountRequest_inventoryId_idx";

-- DropIndex
DROP INDEX "DiscountRequest_inventoryType_idx";

-- DropIndex
DROP INDEX "DiscountRequest_phoneVariantId_idx";

-- DropIndex
DROP INDEX "DiscountRequest_storeId_status_idx";

-- AlterTable
ALTER TABLE "DiscountRequest" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'INR',
ADD COLUMN     "customerId" INTEGER,
ADD COLUMN     "decidedAt" TIMESTAMP(3),
ADD COLUMN     "decidedById" INTEGER,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "reason" TEXT,
ALTER COLUMN "originalPrice" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "requestedPrice" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "modifiedPrice" SET DATA TYPE DECIMAL(10,2);

-- CreateIndex
CREATE INDEX "DiscountRequest_storeId_status_createdAt_idx" ON "DiscountRequest"("storeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscountRequest_employeeId_status_createdAt_idx" ON "DiscountRequest"("employeeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscountRequest_inventoryType_inventoryId_phoneVariantId_st_idx" ON "DiscountRequest"("inventoryType", "inventoryId", "phoneVariantId", "status");

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
