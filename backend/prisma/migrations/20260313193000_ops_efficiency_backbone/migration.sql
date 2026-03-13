-- AlterTable
ALTER TABLE "daily_store_sales" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "export_jobs" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "monthly_store_sales" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "sales_summary_refresh_tasks" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "Quote" (
    "id" SERIAL NOT NULL,
    "quoteNumber" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "leadId" INTEGER,
    "saleId" INTEGER,
    "storeId" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "inventoryType" "InventoryType",
    "inventoryId" INTEGER,
    "phoneVariantId" INTEGER,
    "title" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "paymentMethod" TEXT,
    "paymentLink" TEXT,
    "validUntil" TIMESTAMP(3),
    "notes" TEXT,
    "sharedAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "convertedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryReservation" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "leadId" INTEGER,
    "storeId" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "inventoryType" "InventoryType" NOT NULL,
    "inventoryId" INTEGER NOT NULL,
    "phoneVariantId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "reservedUntil" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "convertedSaleId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryWaitlist" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "leadId" INTEGER,
    "storeId" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "inventoryType" "InventoryType",
    "brand" TEXT,
    "model" TEXT,
    "budgetMin" DOUBLE PRECISION,
    "budgetMax" DOUBLE PRECISION,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "matchedInventoryType" "InventoryType",
    "matchedInventoryId" INTEGER,
    "matchedPhoneVariantId" INTEGER,
    "matchedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryWaitlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerJourney" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "saleId" INTEGER,
    "storeId" INTEGER,
    "journeyType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "triggerAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scheduledFor" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerJourney_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Quote_quoteNumber_key" ON "Quote"("quoteNumber");

-- CreateIndex
CREATE INDEX "Quote_customerId_status_createdAt_idx" ON "Quote"("customerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Quote_leadId_status_idx" ON "Quote"("leadId", "status");

-- CreateIndex
CREATE INDEX "Quote_saleId_idx" ON "Quote"("saleId");

-- CreateIndex
CREATE INDEX "Quote_storeId_status_validUntil_idx" ON "Quote"("storeId", "status", "validUntil");

-- CreateIndex
CREATE INDEX "Quote_phoneVariantId_idx" ON "Quote"("phoneVariantId");

-- CreateIndex
CREATE INDEX "Quote_isActive_idx" ON "Quote"("isActive");

-- CreateIndex
CREATE INDEX "InventoryReservation_customerId_status_reservedUntil_idx" ON "InventoryReservation"("customerId", "status", "reservedUntil");

-- CreateIndex
CREATE INDEX "InventoryReservation_leadId_status_idx" ON "InventoryReservation"("leadId", "status");

-- CreateIndex
CREATE INDEX "InventoryReservation_storeId_status_reservedUntil_idx" ON "InventoryReservation"("storeId", "status", "reservedUntil");

-- CreateIndex
CREATE INDEX "InventoryReservation_inventoryType_inventoryId_phoneVariant_idx" ON "InventoryReservation"("inventoryType", "inventoryId", "phoneVariantId", "status");

-- CreateIndex
CREATE INDEX "InventoryReservation_convertedSaleId_idx" ON "InventoryReservation"("convertedSaleId");

-- CreateIndex
CREATE INDEX "InventoryReservation_isActive_idx" ON "InventoryReservation"("isActive");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_customerId_status_createdAt_idx" ON "InventoryWaitlist"("customerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_leadId_status_idx" ON "InventoryWaitlist"("leadId", "status");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_storeId_status_createdAt_idx" ON "InventoryWaitlist"("storeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_inventoryType_brand_model_status_idx" ON "InventoryWaitlist"("inventoryType", "brand", "model", "status");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_matchedInventoryType_matchedInventoryId_m_idx" ON "InventoryWaitlist"("matchedInventoryType", "matchedInventoryId", "matchedPhoneVariantId");

-- CreateIndex
CREATE INDEX "InventoryWaitlist_isActive_idx" ON "InventoryWaitlist"("isActive");

-- CreateIndex
CREATE INDEX "CustomerJourney_customerId_journeyType_status_idx" ON "CustomerJourney"("customerId", "journeyType", "status");

-- CreateIndex
CREATE INDEX "CustomerJourney_saleId_idx" ON "CustomerJourney"("saleId");

-- CreateIndex
CREATE INDEX "CustomerJourney_storeId_status_scheduledFor_idx" ON "CustomerJourney"("storeId", "status", "scheduledFor");

-- CreateIndex
CREATE INDEX "CustomerJourney_journeyType_status_idx" ON "CustomerJourney"("journeyType", "status");

-- CreateIndex
CREATE INDEX "CustomerJourney_isActive_idx" ON "CustomerJourney"("isActive");

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_convertedSaleId_fkey" FOREIGN KEY ("convertedSaleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryWaitlist" ADD CONSTRAINT "InventoryWaitlist_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryWaitlist" ADD CONSTRAINT "InventoryWaitlist_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryWaitlist" ADD CONSTRAINT "InventoryWaitlist_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryWaitlist" ADD CONSTRAINT "InventoryWaitlist_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerJourney" ADD CONSTRAINT "CustomerJourney_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerJourney" ADD CONSTRAINT "CustomerJourney_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerJourney" ADD CONSTRAINT "CustomerJourney_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;
