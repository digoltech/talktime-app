-- Summary tables for fast analytics reads
CREATE TABLE IF NOT EXISTS "daily_store_sales" (
  "id" SERIAL PRIMARY KEY,
  "storeId" INTEGER NOT NULL REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "salesDate" DATE NOT NULL,
  "inventoryType" "InventoryType" NOT NULL,
  "totalSales" INTEGER NOT NULL DEFAULT 0,
  "totalQuantity" INTEGER NOT NULL DEFAULT 0,
  "totalRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "daily_store_sales_storeId_salesDate_inventoryType_key"
  ON "daily_store_sales" ("storeId", "salesDate", "inventoryType");
CREATE INDEX IF NOT EXISTS "daily_store_sales_storeId_salesDate_idx"
  ON "daily_store_sales" ("storeId", "salesDate");
CREATE INDEX IF NOT EXISTS "daily_store_sales_salesDate_idx"
  ON "daily_store_sales" ("salesDate");

CREATE TABLE IF NOT EXISTS "monthly_store_sales" (
  "id" SERIAL PRIMARY KEY,
  "storeId" INTEGER NOT NULL REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "yearMonth" DATE NOT NULL,
  "inventoryType" "InventoryType" NOT NULL,
  "totalSales" INTEGER NOT NULL DEFAULT 0,
  "totalQuantity" INTEGER NOT NULL DEFAULT 0,
  "totalRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "monthly_store_sales_storeId_yearMonth_inventoryType_key"
  ON "monthly_store_sales" ("storeId", "yearMonth", "inventoryType");
CREATE INDEX IF NOT EXISTS "monthly_store_sales_storeId_yearMonth_idx"
  ON "monthly_store_sales" ("storeId", "yearMonth");
CREATE INDEX IF NOT EXISTS "monthly_store_sales_yearMonth_idx"
  ON "monthly_store_sales" ("yearMonth");

-- Refresh queue table for hybrid incremental + cron reconcile strategy
CREATE TABLE IF NOT EXISTS "sales_summary_refresh_tasks" (
  "id" SERIAL PRIMARY KEY,
  "storeId" INTEGER NOT NULL REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "salesDate" DATE NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "sales_summary_refresh_tasks_storeId_salesDate_status_key"
  ON "sales_summary_refresh_tasks" ("storeId", "salesDate", "status");
CREATE INDEX IF NOT EXISTS "sales_summary_refresh_tasks_status_createdAt_idx"
  ON "sales_summary_refresh_tasks" ("status", "createdAt");

-- Async export jobs table
DO $$ BEGIN
  CREATE TYPE "ExportFormat" AS ENUM ('CSV', 'XLSX', 'JSON');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "ExportJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "export_jobs" (
  "id" SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "type" TEXT NOT NULL,
  "format" "ExportFormat" NOT NULL,
  "filtersJson" JSONB,
  "status" "ExportJobStatus" NOT NULL DEFAULT 'QUEUED',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "objectPath" TEXT,
  "fileName" TEXT,
  "mimeType" TEXT,
  "totalRows" INTEGER,
  "error" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "export_jobs_userId_createdAt_idx"
  ON "export_jobs" ("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "export_jobs_status_createdAt_idx"
  ON "export_jobs" ("status", "createdAt");

