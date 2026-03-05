-- Dashboard performance indexes
CREATE INDEX IF NOT EXISTS "Task_storeId_status_isActive_createdAt_idx"
ON "Task" ("storeId", "status", "isActive", "createdAt");

CREATE INDEX IF NOT EXISTS "Sale_isActive_createdAt_idx"
ON "Sale" ("isActive", "createdAt");

CREATE INDEX IF NOT EXISTS "Sale_storeId_isActive_createdAt_idx"
ON "Sale" ("storeId", "isActive", "createdAt");

