-- CreateTable
CREATE TABLE "RawInventory" (
    "id" SERIAL NOT NULL,
    "branchMRPID" INTEGER,
    "itemID" INTEGER,
    "itemCode" TEXT,
    "itemName" TEXT,
    "mrpRef" INTEGER,
    "branchRef" INTEGER,
    "branchName" TEXT,
    "gstRate" DOUBLE PRECISION,
    "brand" TEXT,
    "category" TEXT,
    "features" TEXT,
    "currentStock" INTEGER,
    "storeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "RawInventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawSales" (
    "id" SERIAL NOT NULL,
    "tranType" TEXT,
    "entryTime" TIMESTAMP(3),
    "branchMRPID" INTEGER,
    "itemID" INTEGER,
    "itemCode" TEXT,
    "mrpRef" INTEGER,
    "branchRef" INTEGER,
    "customerName" TEXT,
    "customerAddress" TEXT,
    "city" TEXT,
    "gstin" TEXT,
    "amount" DOUBLE PRECISION,
    "gstAmount" DOUBLE PRECISION,
    "discountAmount" DOUBLE PRECISION,
    "billNetAmount" DOUBLE PRECISION,
    "quantity" INTEGER,
    "inventoryItemCode" TEXT,
    "storeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RawSales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RawInventory_branchRef_itemCode_idx" ON "RawInventory"("branchRef", "itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "RawInventory_itemID_branchRef_key" ON "RawInventory"("itemID", "branchRef");

-- CreateIndex
CREATE INDEX "RawSales_entryTime_branchRef_idx" ON "RawSales"("entryTime", "branchRef");

-- CreateIndex
CREATE INDEX "RawSales_itemCode_branchRef_idx" ON "RawSales"("itemCode", "branchRef");
