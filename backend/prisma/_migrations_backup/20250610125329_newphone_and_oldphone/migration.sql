-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('FLAT', 'PERCENTAGE');

-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'UPI', 'CASH');

-- CreateEnum
CREATE TYPE "DiscountStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'MODIFIED');

-- CreateEnum
CREATE TYPE "PhoneType" AS ENUM ('NEW', 'OLD');

-- CreateTable
CREATE TABLE "NewPhone" (
    "id" SERIAL NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "companyDiscount" DOUBLE PRECISION,
    "shopDiscount" DOUBLE PRECISION,
    "discountType" "DiscountType",
    "discountCardType" "CardType",
    "discountDuration" INTEGER,
    "stock" INTEGER NOT NULL,
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "storeId" INTEGER NOT NULL,
    "photos" TEXT[],
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NewPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldPhone" (
    "id" SERIAL NOT NULL,
    "imei" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "condition" TEXT,
    "photos" TEXT[],
    "cashifyForm1" JSONB,
    "cashifyForm2" JSONB,
    "price" DOUBLE PRECISION,
    "customerId" INTEGER,
    "boughtById" INTEGER,
    "accessories" JSONB,
    "purchaseReceipt" TEXT,
    "paymentProof" TEXT,
    "storeId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "dealerId" INTEGER,

    CONSTRAINT "OldPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldPhoneSale" (
    "id" SERIAL NOT NULL,
    "oldPhoneId" INTEGER NOT NULL,
    "customerId" INTEGER,
    "employeeId" INTEGER NOT NULL,
    "dealerId" INTEGER,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "paymentAmount" DOUBLE PRECISION NOT NULL,
    "discountApplied" DOUBLE PRECISION,
    "discountCardType" "CardType",
    "discountDuration" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OldPhoneSale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OldPhone_imei_key" ON "OldPhone"("imei");

-- CreateIndex
CREATE UNIQUE INDEX "OldPhoneSale_oldPhoneId_key" ON "OldPhoneSale"("oldPhoneId");

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhone" ADD CONSTRAINT "OldPhone_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhoneSale" ADD CONSTRAINT "OldPhoneSale_oldPhoneId_fkey" FOREIGN KEY ("oldPhoneId") REFERENCES "OldPhone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
