/*
  Warnings:

  - The `refreshRate` column on the `PhoneSpec` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "PhoneSpec" DROP COLUMN "refreshRate",
ADD COLUMN     "refreshRate" INTEGER;
