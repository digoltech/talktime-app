/*
  Warnings:

  - Added the required column `ram` to the `OldPhone` table without a default value. This is not possible if the table is not empty.
  - Added the required column `storage` to the `OldPhone` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "OldPhone_brand_model_idx";

-- AlterTable
ALTER TABLE "OldPhone" ADD COLUMN     "cashifyForm3" JSONB,
ADD COLUMN     "cashifyForm4" JSONB,
ADD COLUMN     "cashifyPrice" DOUBLE PRECISION,
ADD COLUMN     "ram" TEXT NOT NULL,
ADD COLUMN     "storage" TEXT NOT NULL,
ALTER COLUMN "basePrice" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "OldPhone_brand_model_color_idx" ON "OldPhone"("brand", "model", "color");
