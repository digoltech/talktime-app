/*
  Warnings:

  - You are about to drop the column `price` on the `OldPhone` table. All the data in the column will be lost.
  - Added the required column `basePrice` to the `OldPhone` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "OldPhone" DROP COLUMN "price",
ADD COLUMN     "basePrice" DOUBLE PRECISION NOT NULL;
