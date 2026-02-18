/*
  Warnings:

  - You are about to drop the column `stockThreshold` on the `NewPhone` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "NewPhone" DROP COLUMN "stockThreshold",
ADD COLUMN     "totalStock" INTEGER NOT NULL DEFAULT 0;
