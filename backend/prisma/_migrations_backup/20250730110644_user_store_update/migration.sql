/*
  Warnings:

  - The `aadharImage` column on the `CustomerIdentity` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `country` on the `Store` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[aadharNumber]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[panCardNumber]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "CustomerIdentity" DROP COLUMN "aadharImage",
ADD COLUMN     "aadharImage" TEXT[];

-- AlterTable
ALTER TABLE "Store" DROP COLUMN "country",
ADD COLUMN     "googleMapsLink" TEXT,
ADD COLUMN     "whatsappLink" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "aadharImage" TEXT[],
ADD COLUMN     "aadharNumber" TEXT,
ADD COLUMN     "panCardImage" TEXT,
ADD COLUMN     "panCardNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_aadharNumber_key" ON "User"("aadharNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_panCardNumber_key" ON "User"("panCardNumber");
