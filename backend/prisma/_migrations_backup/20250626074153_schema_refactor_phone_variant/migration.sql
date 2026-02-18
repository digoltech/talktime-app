/*
  Warnings:

  - You are about to drop the column `sold` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `stock` on the `NewPhone` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[baseVariantId]` on the table `NewPhone` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Sale_createdAt_idx";

-- DropIndex
DROP INDEX "Sale_customerId_idx";

-- DropIndex
DROP INDEX "Sale_employeeId_idx";

-- DropIndex
DROP INDEX "Sale_inventoryId_idx";

-- DropIndex
DROP INDEX "Sale_storeId_idx";

-- AlterTable
ALTER TABLE "DiscountRequest" ADD COLUMN     "phoneVariantId" INTEGER;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "phoneVariantId" INTEGER;

-- AlterTable
ALTER TABLE "NewPhone" DROP COLUMN "sold",
DROP COLUMN "stock",
ADD COLUMN     "baseVariantId" INTEGER,
ALTER COLUMN "stockThreshold" SET DEFAULT 2;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "phoneVariantId" INTEGER;

-- CreateTable
CREATE TABLE "PhoneVariant" (
    "id" SERIAL NOT NULL,
    "newPhoneId" INTEGER NOT NULL,
    "ram" TEXT NOT NULL,
    "storage" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "stockThreshold" INTEGER DEFAULT 2,
    "isBase" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "discountId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhoneVariant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PhoneVariant_ram_idx" ON "PhoneVariant"("ram");

-- CreateIndex
CREATE INDEX "PhoneVariant_storage_idx" ON "PhoneVariant"("storage");

-- CreateIndex
CREATE INDEX "PhoneVariant_color_idx" ON "PhoneVariant"("color");

-- CreateIndex
CREATE INDEX "PhoneVariant_price_idx" ON "PhoneVariant"("price");

-- CreateIndex
CREATE INDEX "PhoneVariant_stock_idx" ON "PhoneVariant"("stock");

-- CreateIndex
CREATE INDEX "PhoneVariant_stockThreshold_idx" ON "PhoneVariant"("stockThreshold");

-- CreateIndex
CREATE INDEX "PhoneVariant_discountId_idx" ON "PhoneVariant"("discountId");

-- CreateIndex
CREATE INDEX "PhoneVariant_isActive_idx" ON "PhoneVariant"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PhoneVariant_newPhoneId_ram_storage_color_key" ON "PhoneVariant"("newPhoneId", "ram", "storage", "color");

-- CreateIndex
CREATE INDEX "DiscountRequest_phoneVariantId_idx" ON "DiscountRequest"("phoneVariantId");

-- CreateIndex
CREATE INDEX "Lead_phoneVariantId_idx" ON "Lead"("phoneVariantId");

-- CreateIndex
CREATE UNIQUE INDEX "NewPhone_baseVariantId_key" ON "NewPhone"("baseVariantId");

-- CreateIndex
CREATE INDEX "Sale_phoneVariantId_idx" ON "Sale"("phoneVariantId");

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_baseVariantId_fkey" FOREIGN KEY ("baseVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneVariant" ADD CONSTRAINT "PhoneVariant_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneVariant" ADD CONSTRAINT "PhoneVariant_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
