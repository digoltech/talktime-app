/*
  Warnings:

  - The values [OTHER] on the enum `InventoryType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DiscountType" ADD VALUE 'FIXED';
ALTER TYPE "DiscountType" ADD VALUE 'OTHER';

-- AlterEnum
BEGIN;
CREATE TYPE "InventoryType_new" AS ENUM ('NEW_PHONE', 'OLD_PHONE', 'AIRBUDS', 'CHARGER', 'CASE', 'SCREEN_PROTECTOR', 'HEADPHONES', 'SPEAKER', 'POWER_BANK', 'CABLE', 'OTHER_INVENTORY');
ALTER TABLE "Sale" ALTER COLUMN "inventoryType" TYPE "InventoryType_new" USING ("inventoryType"::text::"InventoryType_new");
ALTER TABLE "Discount" ALTER COLUMN "applicableTo" TYPE "InventoryType_new"[] USING ("applicableTo"::text::"InventoryType_new"[]);
ALTER TABLE "OtherInventory" ALTER COLUMN "type" TYPE "InventoryType_new" USING ("type"::text::"InventoryType_new");
ALTER TABLE "DiscountRequest" ALTER COLUMN "inventoryType" TYPE "InventoryType_new" USING ("inventoryType"::text::"InventoryType_new");
ALTER TABLE "Lead" ALTER COLUMN "inventoryType" TYPE "InventoryType_new" USING ("inventoryType"::text::"InventoryType_new");
ALTER TYPE "InventoryType" RENAME TO "InventoryType_old";
ALTER TYPE "InventoryType_new" RENAME TO "InventoryType";
DROP TYPE "InventoryType_old";
COMMIT;
