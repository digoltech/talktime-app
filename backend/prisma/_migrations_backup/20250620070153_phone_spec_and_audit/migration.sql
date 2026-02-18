/*
  Warnings:

  - You are about to drop the column `color` on the `NewPhone` table. All the data in the column will be lost.
  - You are about to drop the column `photos` on the `NewPhone` table. All the data in the column will be lost.
  - Added the required column `baseColor` to the `NewPhone` table without a default value. This is not possible if the table is not empty.
  - Added the required column `basePrice` to the `NewPhone` table without a default value. This is not possible if the table is not empty.
  - Added the required column `baseRam` to the `NewPhone` table without a default value. This is not possible if the table is not empty.
  - Added the required column `baseStorage` to the `NewPhone` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OsType" AS ENUM ('ANDROID', 'IOS');

-- AlterTable
ALTER TABLE "NewPhone" DROP COLUMN "color",
DROP COLUMN "photos",
ADD COLUMN     "baseColor" TEXT NOT NULL,
ADD COLUMN     "basePrice" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "baseRam" TEXT NOT NULL,
ADD COLUMN     "baseStorage" TEXT NOT NULL,
ADD COLUMN     "phoneLink" TEXT,
ALTER COLUMN "stock" SET DEFAULT 1;

-- CreateTable
CREATE TABLE "PhoneSpec" (
    "id" SERIAL NOT NULL,
    "newPhoneId" INTEGER NOT NULL,
    "ram" TEXT[],
    "storage" TEXT[],
    "photos" TEXT[],
    "colors" TEXT[],
    "resolution" TEXT,
    "screenType" TEXT,
    "screenSize" TEXT,
    "refreshRate" TEXT,
    "os" "OsType",
    "osVersion" TEXT,
    "battery" TEXT,
    "processor" TEXT,
    "frontCamera" TEXT,
    "rearCamera" TEXT,
    "extraDetails" JSONB,
    "gamingPhone" BOOLEAN DEFAULT false,
    "companyWarrantyPeriod" INTEGER,
    "shopWarrantyPeriod" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhoneSpec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" INTEGER,
    "userId" INTEGER,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhoneSpec_newPhoneId_key" ON "PhoneSpec"("newPhoneId");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "Lead_customerId_idx" ON "Lead"("customerId");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_brand_idx" ON "Lead"("brand");

-- CreateIndex
CREATE INDEX "Lead_model_idx" ON "Lead"("model");

-- CreateIndex
CREATE INDEX "NewPhone_brand_model_idx" ON "NewPhone"("brand", "model");

-- CreateIndex
CREATE INDEX "OldPhone_brand_model_idx" ON "OldPhone"("brand", "model");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_phoneNumber_idx" ON "User"("phoneNumber");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_storeId_idx" ON "User"("storeId");

-- CreateIndex
CREATE INDEX "User_name_idx" ON "User"("name");

-- AddForeignKey
ALTER TABLE "PhoneSpec" ADD CONSTRAINT "PhoneSpec_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
