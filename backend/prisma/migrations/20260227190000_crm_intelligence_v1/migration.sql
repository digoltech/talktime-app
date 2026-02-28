-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "CRMRuleScopeType" AS ENUM ('GLOBAL', 'STORE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "LeadRecommendedAction" AS ENUM ('CALL_NOW', 'SEND_OFFER', 'SCHEDULE_VISIT', 'PRICE_DROP_ALERT', 'NURTURE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "LeadRecommendationPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "LeadRecommendationStatus" AS ENUM ('OPEN', 'ACTED', 'DISMISSED', 'EXPIRED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "scoreUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LeadScoreSnapshot" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "reasonCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reasonBreakdown" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeadScoreSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CRMRuleConfig" (
    "id" SERIAL NOT NULL,
    "scopeType" "CRMRuleScopeType" NOT NULL,
    "storeId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "weights" JSONB NOT NULL,
    "thresholds" JSONB NOT NULL,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CRMRuleConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LeadRecommendation" (
    "id" SERIAL NOT NULL,
    "leadId" INTEGER NOT NULL,
    "recommendedAction" "LeadRecommendedAction" NOT NULL,
    "priority" "LeadRecommendationPriority" NOT NULL DEFAULT 'MEDIUM',
    "confidence" INTEGER NOT NULL DEFAULT 50,
    "payload" JSONB,
    "status" "LeadRecommendationStatus" NOT NULL DEFAULT 'OPEN',
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actedAt" TIMESTAMP(3),
    "actedById" INTEGER,
    CONSTRAINT "LeadRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CampaignRecommendation" (
    "id" SERIAL NOT NULL,
    "storeId" INTEGER,
    "campaignContext" JSONB,
    "topSegments" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    CONSTRAINT "CampaignRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Lead_scoreUpdatedAt_idx" ON "Lead"("scoreUpdatedAt");
CREATE INDEX IF NOT EXISTS "Lead_leadScore_idx" ON "Lead"("leadScore");
CREATE INDEX IF NOT EXISTS "LeadScoreSnapshot_leadId_computedAt_idx" ON "LeadScoreSnapshot"("leadId", "computedAt");
CREATE INDEX IF NOT EXISTS "LeadScoreSnapshot_score_idx" ON "LeadScoreSnapshot"("score");
CREATE INDEX IF NOT EXISTS "CRMRuleConfig_scopeType_storeId_isActive_idx" ON "CRMRuleConfig"("scopeType", "storeId", "isActive");
CREATE INDEX IF NOT EXISTS "LeadRecommendation_leadId_status_idx" ON "LeadRecommendation"("leadId", "status");
CREATE INDEX IF NOT EXISTS "LeadRecommendation_generatedAt_idx" ON "LeadRecommendation"("generatedAt");
CREATE INDEX IF NOT EXISTS "CampaignRecommendation_storeId_generatedAt_idx" ON "CampaignRecommendation"("storeId", "generatedAt");

-- AddForeignKey
ALTER TABLE "LeadScoreSnapshot" ADD CONSTRAINT "LeadScoreSnapshot_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CRMRuleConfig" ADD CONSTRAINT "CRMRuleConfig_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CRMRuleConfig" ADD CONSTRAINT "CRMRuleConfig_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeadRecommendation" ADD CONSTRAINT "LeadRecommendation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadRecommendation" ADD CONSTRAINT "LeadRecommendation_actedById_fkey" FOREIGN KEY ("actedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CampaignRecommendation" ADD CONSTRAINT "CampaignRecommendation_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill
UPDATE "Lead" SET "leadScore" = 0 WHERE "leadScore" IS NULL;
