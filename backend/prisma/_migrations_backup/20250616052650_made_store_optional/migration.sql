-- DropForeignKey
ALTER TABLE "DiscountRequest" DROP CONSTRAINT "DiscountRequest_storeId_fkey";

-- AlterTable
ALTER TABLE "DiscountRequest" ALTER COLUMN "storeId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;
