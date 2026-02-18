/*
  Warnings:

  - You are about to drop the column `aadharImage` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `aadharNumber` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `panCardImage` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `panCardNumber` on the `Customer` table. All the data in the column will be lost.
  - You are about to drop the column `customerCardDetails` on the `DiscountRequest` table. All the data in the column will be lost.
  - You are about to drop the column `discountCardType` on the `DiscountRequest` table. All the data in the column will be lost.
  - You are about to drop the column `discountDuration` on the `DiscountRequest` table. All the data in the column will be lost.
  - You are about to drop the column `phoneId` on the `DiscountRequest` table. All the data in the column will be lost.
  - You are about to drop the column `phoneId` on the `Lead` table. All the data in the column will be lost.
  - You are about to drop the column `companyDiscount` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `discountCardType` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `discountDuration` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `discountType` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `shopDiscount` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `dealerId` on the `OldPhone` table. All the data in the column will be lost.
  - You are about to drop the column `discountApplied` on the `Sale` table. All the data in the column will be lost.
  - You are about to drop the column `phoneId` on the `Sale` table. All the data in the column will be lost.
  - You are about to drop the column `storeName` on the `User` table. All the data in the column will be lost.
  - You are about to drop the `Dealer` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `OldPhoneSale` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `inventoryId` to the `DiscountRequest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `inventoryType` to the `DiscountRequest` table without a default value. This is not possible if the table is not empty.
  - Made the column `storeId` on table `DiscountRequest` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `inventoryId` to the `Sale` table without a default value. This is not possible if the table is not empty.
  - Added the required column `inventoryType` to the `Sale` table without a default value. This is not possible if the table is not empty.
  - Added the required column `storeId` to the `Sale` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "CustomerRole" AS ENUM ('CUSTOMER', 'DEALER');

-- CreateEnum
CREATE TYPE "InventoryType" AS ENUM ('NEW_PHONE', 'OLD_PHONE', 'AIRBUDS', 'CHARGER', 'CASE', 'SCREEN_PROTECTOR', 'HEADPHONES', 'SPEAKER', 'POWER_BANK', 'CABLE', 'OTHER');

-- DropForeignKey
ALTER TABLE "DiscountRequest" DROP CONSTRAINT "DiscountRequest_phoneId_fkey";

-- DropForeignKey
ALTER TABLE "DiscountRequest" DROP CONSTRAINT "DiscountRequest_storeId_fkey";

-- DropForeignKey
ALTER TABLE "Lead" DROP CONSTRAINT "Lead_phoneId_fkey";

-- DropForeignKey
ALTER TABLE "OldPhone" DROP CONSTRAINT "OldPhone_dealerId_fkey";

-- DropForeignKey
ALTER TABLE "OldPhoneSale" DROP CONSTRAINT "OldPhoneSale_customerId_fkey";

-- DropForeignKey
ALTER TABLE "OldPhoneSale" DROP CONSTRAINT "OldPhoneSale_dealerId_fkey";

-- DropForeignKey
ALTER TABLE "OldPhoneSale" DROP CONSTRAINT "OldPhoneSale_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "OldPhoneSale" DROP CONSTRAINT "OldPhoneSale_oldPhoneId_fkey";

-- DropForeignKey
ALTER TABLE "Sale" DROP CONSTRAINT "Sale_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "Sale" DROP CONSTRAINT "Sale_phoneId_fkey";

-- AlterTable
ALTER TABLE "Customer" DROP COLUMN "aadharImage",
DROP COLUMN "aadharNumber",
DROP COLUMN "panCardImage",
DROP COLUMN "panCardNumber",
ADD COLUMN     "role" "CustomerRole" NOT NULL DEFAULT 'CUSTOMER';

-- AlterTable
ALTER TABLE "DiscountRequest" DROP COLUMN "customerCardDetails",
DROP COLUMN "discountCardType",
DROP COLUMN "discountDuration",
DROP COLUMN "phoneId",
ADD COLUMN     "discountId" INTEGER,
ADD COLUMN     "inventoryId" INTEGER NOT NULL,
ADD COLUMN     "inventoryType" "InventoryType" NOT NULL,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "storeId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "phoneId",
ADD COLUMN     "inventoryId" INTEGER,
ADD COLUMN     "inventoryType" "InventoryType",
ADD COLUMN     "newPhoneId" INTEGER,
ADD COLUMN     "otherInventoryId" INTEGER;

-- AlterTable
ALTER TABLE "NewPhone" DROP COLUMN "companyDiscount",
DROP COLUMN "discountCardType",
DROP COLUMN "discountDuration",
DROP COLUMN "discountType",
DROP COLUMN "shopDiscount",
ADD COLUMN     "discountId" INTEGER,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sold" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stockThreshold" INTEGER DEFAULT 3;

-- AlterTable
ALTER TABLE "OldPhone" DROP COLUMN "dealerId",
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Sale" DROP COLUMN "discountApplied",
DROP COLUMN "phoneId",
ADD COLUMN     "discountId" INTEGER,
ADD COLUMN     "inventoryId" INTEGER NOT NULL,
ADD COLUMN     "inventoryType" "InventoryType" NOT NULL,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'COMPLETED',
ADD COLUMN     "storeId" INTEGER NOT NULL,
ALTER COLUMN "employeeId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "storeName";

-- DropTable
DROP TABLE "Dealer";

-- DropTable
DROP TABLE "OldPhoneSale";

-- DropEnum
DROP TYPE "PhoneType";

-- CreateTable
CREATE TABLE "OtherInventorySpec" (
    "id" SERIAL NOT NULL,
    "otherInventoryId" INTEGER NOT NULL,
    "attributes" JSONB NOT NULL,
    "photos" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtherInventorySpec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Discount" (
    "id" SERIAL NOT NULL,
    "discountType" "DiscountType",
    "discountCardType" "CardType",
    "discountDuration" INTEGER,
    "companyDiscount" DOUBLE PRECISION,
    "shopDiscount" DOUBLE PRECISION,
    "applicableTo" "InventoryType"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Discount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIdentity" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "aadharNumber" TEXT,
    "aadharImage" TEXT,
    "panCardNumber" TEXT,
    "panCardImage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtherInventory" (
    "id" SERIAL NOT NULL,
    "type" "InventoryType" NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "description" TEXT,
    "basePrice" DOUBLE PRECISION NOT NULL,
    "discountId" INTEGER,
    "stock" INTEGER NOT NULL DEFAULT 1,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "stockThreshold" INTEGER DEFAULT 3,
    "photos" TEXT[],
    "storeId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtherInventory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OtherInventorySpec_otherInventoryId_key" ON "OtherInventorySpec"("otherInventoryId");

-- CreateIndex
CREATE INDEX "Discount_discountType_idx" ON "Discount"("discountType");

-- CreateIndex
CREATE INDEX "Discount_discountCardType_idx" ON "Discount"("discountCardType");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerIdentity_customerId_key" ON "CustomerIdentity"("customerId");

-- CreateIndex
CREATE INDEX "CustomerIdentity_customerId_idx" ON "CustomerIdentity"("customerId");

-- CreateIndex
CREATE INDEX "OtherInventory_type_brand_model_idx" ON "OtherInventory"("type", "brand", "model");

-- CreateIndex
CREATE INDEX "OtherInventory_storeId_idx" ON "OtherInventory"("storeId");

-- CreateIndex
CREATE INDEX "OtherInventory_discountId_idx" ON "OtherInventory"("discountId");

-- CreateIndex
CREATE INDEX "OtherInventory_isActive_idx" ON "OtherInventory"("isActive");

-- CreateIndex
CREATE INDEX "OtherInventory_storeId_type_isActive_idx" ON "OtherInventory"("storeId", "type", "isActive");

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");

-- CreateIndex
CREATE INDEX "Customer_role_idx" ON "Customer"("role");

-- CreateIndex
CREATE INDEX "Customer_city_idx" ON "Customer"("city");

-- CreateIndex
CREATE INDEX "DiscountRequest_inventoryId_idx" ON "DiscountRequest"("inventoryId");

-- CreateIndex
CREATE INDEX "DiscountRequest_inventoryType_idx" ON "DiscountRequest"("inventoryType");

-- CreateIndex
CREATE INDEX "DiscountRequest_discountId_idx" ON "DiscountRequest"("discountId");

-- CreateIndex
CREATE INDEX "DiscountRequest_employeeId_idx" ON "DiscountRequest"("employeeId");

-- CreateIndex
CREATE INDEX "DiscountRequest_storeId_idx" ON "DiscountRequest"("storeId");

-- CreateIndex
CREATE INDEX "DiscountRequest_isActive_idx" ON "DiscountRequest"("isActive");

-- CreateIndex
CREATE INDEX "DiscountRequest_storeId_status_idx" ON "DiscountRequest"("storeId", "status");

-- CreateIndex
CREATE INDEX "Lead_inventoryId_idx" ON "Lead"("inventoryId");

-- CreateIndex
CREATE INDEX "Lead_inventoryType_idx" ON "Lead"("inventoryType");

-- CreateIndex
CREATE INDEX "NewPhone_storeId_idx" ON "NewPhone"("storeId");

-- CreateIndex
CREATE INDEX "NewPhone_discountId_idx" ON "NewPhone"("discountId");

-- CreateIndex
CREATE INDEX "NewPhone_isActive_idx" ON "NewPhone"("isActive");

-- CreateIndex
CREATE INDEX "NewPhone_storeId_isActive_availability_idx" ON "NewPhone"("storeId", "isActive", "availability");

-- CreateIndex
CREATE INDEX "OldPhone_storeId_idx" ON "OldPhone"("storeId");

-- CreateIndex
CREATE INDEX "OldPhone_isActive_idx" ON "OldPhone"("isActive");

-- CreateIndex
CREATE INDEX "OldPhone_storeId_isActive_idx" ON "OldPhone"("storeId", "isActive");

-- CreateIndex
CREATE INDEX "PhoneSpec_os_idx" ON "PhoneSpec"("os");

-- CreateIndex
CREATE INDEX "PhoneSpec_ram_storage_idx" ON "PhoneSpec"("ram", "storage");

-- CreateIndex
CREATE INDEX "PhoneSpec_frontCamera_rearCamera_idx" ON "PhoneSpec"("frontCamera", "rearCamera");

-- CreateIndex
CREATE INDEX "Sale_customerId_idx" ON "Sale"("customerId");

-- CreateIndex
CREATE INDEX "Sale_employeeId_idx" ON "Sale"("employeeId");

-- CreateIndex
CREATE INDEX "Sale_storeId_idx" ON "Sale"("storeId");

-- CreateIndex
CREATE INDEX "Sale_paymentMethod_idx" ON "Sale"("paymentMethod");

-- CreateIndex
CREATE INDEX "Sale_createdAt_idx" ON "Sale"("createdAt");

-- CreateIndex
CREATE INDEX "Sale_status_idx" ON "Sale"("status");

-- CreateIndex
CREATE INDEX "Sale_inventoryId_idx" ON "Sale"("inventoryId");

-- CreateIndex
CREATE INDEX "Sale_discountId_idx" ON "Sale"("discountId");

-- CreateIndex
CREATE INDEX "Sale_storeId_createdAt_idx" ON "Sale"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "Sale_isActive_idx" ON "Sale"("isActive");

-- CreateIndex
CREATE INDEX "Sale_inventoryType_inventoryId_idx" ON "Sale"("inventoryType", "inventoryId");

-- CreateIndex
CREATE INDEX "Store_name_isActive_idx" ON "Store"("name", "isActive");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE INDEX "User_storeId_role_isActive_idx" ON "User"("storeId", "role", "isActive");

-- AddForeignKey
ALTER TABLE "OtherInventorySpec" ADD CONSTRAINT "OtherInventorySpec_otherInventoryId_fkey" FOREIGN KEY ("otherInventoryId") REFERENCES "OtherInventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerIdentity" ADD CONSTRAINT "CustomerIdentity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_otherInventoryId_fkey" FOREIGN KEY ("otherInventoryId") REFERENCES "OtherInventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
