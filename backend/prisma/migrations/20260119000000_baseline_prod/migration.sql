-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'EMPLOYEE', 'STORE_MANAGER');

-- CreateEnum
CREATE TYPE "CustomerRole" AS ENUM ('CUSTOMER', 'DEALER');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('FLAT', 'PERCENTAGE', 'FIXED', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'UPI', 'CASH');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DiscountStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'MODIFIED');

-- CreateEnum
CREATE TYPE "InventoryType" AS ENUM ('NEW_PHONE', 'OLD_PHONE', 'AIRBUDS', 'CHARGER', 'CASE', 'SCREEN_PROTECTOR', 'HEADPHONES', 'SPEAKER', 'POWER_BANK', 'CABLE', 'OTHER_INVENTORY');

-- CreateEnum
CREATE TYPE "OsType" AS ENUM ('ANDROID', 'IOS');

-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'PUSH', 'EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENDING', 'SENT', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CampaignChannel" AS ENUM ('WHATSAPP', 'PUSH', 'EMAIL');

-- CreateEnum
CREATE TYPE "WhatsAppDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "TemplateCategory" AS ENUM ('MARKETING', 'UTILITY', 'AUTHENTICATION');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Task" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "createdById" INTEGER NOT NULL,
    "assignedToId" INTEGER,
    "storeId" INTEGER,
    "relatedEntity" TEXT,
    "relatedId" INTEGER,
    "dueDate" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "adminComment" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Store" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "pinCode" TEXT,
    "state" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "googleMapsLink" TEXT,
    "whatsappLink" TEXT,
    "phoneNumber" TEXT,
    "whatsappAccessToken" TEXT,
    "whatsappBusinessAccId" TEXT,
    "whatsappPhoneNumberId" TEXT,

    CONSTRAINT "Store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'EMPLOYEE',
    "storeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "adminId" INTEGER,
    "address" TEXT,
    "city" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLogin" TIMESTAMP(3),
    "otp" TEXT,
    "otpExpiresAt" TIMESTAMP(3),
    "otpVerified" BOOLEAN NOT NULL DEFAULT false,
    "password" TEXT NOT NULL,
    "pinCode" TEXT,
    "profilePicture" TEXT,
    "refreshToken" TEXT,
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "state" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "aadharImage" TEXT[],
    "aadharNumber" TEXT,
    "panCardImage" TEXT,
    "panCardNumber" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewPhone" (
    "id" SERIAL NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "storeId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "baseColor" TEXT NOT NULL,
    "basePrice" DOUBLE PRECISION NOT NULL,
    "baseRam" TEXT NOT NULL,
    "baseStorage" TEXT NOT NULL,
    "phoneLink" TEXT,
    "basePhoto" TEXT,
    "discountId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "baseVariantId" INTEGER,
    "totalStock" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NewPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhoneVariant" (
    "id" SERIAL NOT NULL,
    "newPhoneId" INTEGER NOT NULL,
    "ram" TEXT NOT NULL,
    "storage" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "stockThreshold" INTEGER DEFAULT 2,
    "isBase" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "discountId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhoneVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhoneSpec" (
    "id" SERIAL NOT NULL,
    "newPhoneId" INTEGER NOT NULL,
    "ram" TEXT[],
    "storage" TEXT[],
    "photos" TEXT[],
    "colors" TEXT[],
    "resolution" TEXT,
    "screenType" TEXT,
    "screenSize" TEXT,
    "os" "OsType",
    "osVersion" TEXT,
    "battery" TEXT,
    "processor" TEXT,
    "frontCamera" TEXT,
    "rearCamera" TEXT,
    "extraDetails" JSONB,
    "gamingPhone" BOOLEAN DEFAULT false,
    "companyWarrantyPeriod" INTEGER,
    "shopWarrantyPeriod" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "refreshRate" INTEGER,

    CONSTRAINT "PhoneSpec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "employeeId" INTEGER,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "cardDetails" JSONB,
    "upiId" TEXT,
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "discountId" INTEGER,
    "inventoryId" INTEGER NOT NULL,
    "inventoryType" "InventoryType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "storeId" INTEGER NOT NULL,
    "phoneVariantId" INTEGER,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtherInventorySpec" (
    "id" SERIAL NOT NULL,
    "otherInventoryId" INTEGER NOT NULL,
    "attributes" JSONB NOT NULL,
    "photos" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtherInventorySpec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Discount" (
    "id" SERIAL NOT NULL,
    "discountType" "DiscountType",
    "discountCardType" "CardType",
    "discountDuration" INTEGER,
    "companyDiscount" DOUBLE PRECISION,
    "shopDiscount" DOUBLE PRECISION,
    "applicableTo" "InventoryType"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Discount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldPhone" (
    "id" SERIAL NOT NULL,
    "imei" TEXT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "condition" TEXT,
    "photos" TEXT[],
    "cashifyForm1" JSONB,
    "cashifyForm2" JSONB,
    "customerId" INTEGER,
    "boughtById" INTEGER,
    "accessories" JSONB,
    "purchaseReceipt" TEXT,
    "paymentProof" TEXT,
    "storeId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "basePrice" DOUBLE PRECISION,
    "finalPurchasePrice" DECIMAL(10,2) DEFAULT 0,
    "isPurchased" BOOLEAN NOT NULL DEFAULT false,
    "pricingMax" DECIMAL(10,2),
    "pricingMin" DECIMAL(10,2),
    "purchaseStatus" "PurchaseStatus" NOT NULL DEFAULT 'PENDING',
    "purchasedAt" TIMESTAMP(3),
    "cashifyForm3" JSONB,
    "cashifyForm4" JSONB,
    "cashifyPrice" DOUBLE PRECISION,
    "ram" TEXT NOT NULL,
    "storage" TEXT NOT NULL,
    "comment" TEXT,

    CONSTRAINT "OldPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "pinCode" TEXT,
    "city" TEXT,
    "district" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "country" TEXT,
    "state" TEXT,
    "role" "CustomerRole" NOT NULL DEFAULT 'CUSTOMER',
    "lastInteraction" TIMESTAMP(3),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIdentity" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "aadharNumber" TEXT,
    "panCardNumber" TEXT,
    "panCardImage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "aadharImage" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CustomerIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtherInventory" (
    "id" SERIAL NOT NULL,
    "type" "InventoryType" NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "description" TEXT,
    "basePrice" DOUBLE PRECISION NOT NULL,
    "discountId" INTEGER,
    "stock" INTEGER NOT NULL DEFAULT 1,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "stockThreshold" INTEGER DEFAULT 3,
    "photos" TEXT[],
    "storeId" INTEGER NOT NULL,
    "addedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtherInventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscountRequest" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "customerName" TEXT,
    "originalPrice" DECIMAL(10,2) NOT NULL,
    "requestedPrice" DECIMAL(10,2) NOT NULL,
    "status" "DiscountStatus" NOT NULL DEFAULT 'PENDING',
    "adminComment" TEXT,
    "modifiedPrice" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "storeId" INTEGER NOT NULL,
    "discountId" INTEGER,
    "inventoryId" INTEGER NOT NULL,
    "inventoryType" "InventoryType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "phoneVariantId" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "customerId" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "decidedById" INTEGER,
    "expiresAt" TIMESTAMP(3),
    "reason" TEXT,

    CONSTRAINT "DiscountRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "color" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reminderType" TEXT,
    "lastReminder" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "inventoryId" INTEGER,
    "inventoryType" "InventoryType",
    "newPhoneId" INTEGER,
    "otherInventoryId" INTEGER,
    "phoneVariantId" INTEGER,
    "leadScore" INTEGER DEFAULT 0,
    "nextFollowUp" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "leadId" INTEGER,
    "createdById" INTEGER NOT NULL,
    "assignedToId" INTEGER,
    "note" TEXT,
    "followUpDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "type" TEXT,
    "storeId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "offerLink" TEXT,
    "createdById" INTEGER NOT NULL,
    "storeId" INTEGER,
    "sentToCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "mediaType" TEXT,
    "mediaUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "channel" "CampaignChannel" NOT NULL DEFAULT 'WHATSAPP',
    "deliveredCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "filterCriteria" JSONB,
    "messageTemplateId" INTEGER,
    "readCount" INTEGER NOT NULL DEFAULT 0,
    "scheduledAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "whatsappTemplateName" TEXT,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignRecipient" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER NOT NULL,
    "customerId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),
    "deliveryStatus" "WhatsAppDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "failureReason" TEXT,
    "readAt" TIMESTAMP(3),
    "storeId" INTEGER,
    "whatsappMessageId" TEXT,

    CONSTRAINT "CampaignRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerActivity" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "activityType" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" INTEGER,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CustomerActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppMessageLog" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER,
    "customerId" INTEGER NOT NULL,
    "storeId" INTEGER,
    "phoneNumber" TEXT NOT NULL,
    "templateName" TEXT,
    "messageId" TEXT,
    "messageContent" TEXT,
    "mediaUrl" TEXT,
    "status" "WhatsAppDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lastRetryAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppMessageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageTemplate" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "variables" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "mediaType" TEXT,
    "mediaUrl" TEXT,
    "bodyContent" TEXT NOT NULL,
    "buttons" JSONB,
    "category" "TemplateCategory" NOT NULL DEFAULT 'MARKETING',
    "createdById" INTEGER,
    "displayName" TEXT NOT NULL,
    "footerContent" TEXT,
    "headerContent" TEXT,
    "headerType" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "rejectionReason" TEXT,
    "sampleValues" JSONB,
    "storeId" INTEGER,
    "whatsappStatus" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "whatsappTemplateId" TEXT,
    "whatsappTemplateName" TEXT,

    CONSTRAINT "MessageTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduledNotification" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER,
    "userId" INTEGER,
    "templateId" INTEGER,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "followUpId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ScheduledNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" INTEGER,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "priority" "NotificationPriority" NOT NULL DEFAULT 'NORMAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationEvent" (
    "id" SERIAL NOT NULL,
    "eventType" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" INTEGER,
    "payload" JSONB,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NotificationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationDelivery" (
    "id" SERIAL NOT NULL,
    "notificationId" INTEGER NOT NULL,
    "deviceToken" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" INTEGER,

    CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserDevice" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" INTEGER,
    "userId" INTEGER,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "storeId" INTEGER,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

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
CREATE INDEX "Task_priority_idx" ON "Task"("priority");

-- CreateIndex
CREATE INDEX "Task_status_idx" ON "Task"("status");

-- CreateIndex
CREATE INDEX "Task_storeId_idx" ON "Task"("storeId");

-- CreateIndex
CREATE INDEX "Task_createdById_idx" ON "Task"("createdById");

-- CreateIndex
CREATE INDEX "Task_assignedToId_idx" ON "Task"("assignedToId");

-- CreateIndex
CREATE INDEX "Task_relatedEntity_relatedId_idx" ON "Task"("relatedEntity", "relatedId");

-- CreateIndex
CREATE INDEX "Store_name_city_idx" ON "Store"("name", "city");

-- CreateIndex
CREATE INDEX "Store_name_isActive_idx" ON "Store"("name", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phoneNumber_key" ON "User"("phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_aadharNumber_key" ON "User"("aadharNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_panCardNumber_key" ON "User"("panCardNumber");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_phoneNumber_idx" ON "User"("phoneNumber");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_storeId_idx" ON "User"("storeId");

-- CreateIndex
CREATE INDEX "User_name_idx" ON "User"("name");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE INDEX "User_storeId_role_isActive_idx" ON "User"("storeId", "role", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "NewPhone_baseVariantId_key" ON "NewPhone"("baseVariantId");

-- CreateIndex
CREATE INDEX "NewPhone_brand_model_idx" ON "NewPhone"("brand", "model");

-- CreateIndex
CREATE INDEX "NewPhone_storeId_idx" ON "NewPhone"("storeId");

-- CreateIndex
CREATE INDEX "NewPhone_discountId_idx" ON "NewPhone"("discountId");

-- CreateIndex
CREATE INDEX "NewPhone_isActive_idx" ON "NewPhone"("isActive");

-- CreateIndex
CREATE INDEX "NewPhone_storeId_isActive_availability_idx" ON "NewPhone"("storeId", "isActive", "availability");

-- CreateIndex
CREATE INDEX "PhoneVariant_ram_idx" ON "PhoneVariant"("ram");

-- CreateIndex
CREATE INDEX "PhoneVariant_storage_idx" ON "PhoneVariant"("storage");

-- CreateIndex
CREATE INDEX "PhoneVariant_color_idx" ON "PhoneVariant"("color");

-- CreateIndex
CREATE INDEX "PhoneVariant_price_idx" ON "PhoneVariant"("price");

-- CreateIndex
CREATE INDEX "PhoneVariant_stock_idx" ON "PhoneVariant"("stock");

-- CreateIndex
CREATE INDEX "PhoneVariant_stockThreshold_idx" ON "PhoneVariant"("stockThreshold");

-- CreateIndex
CREATE INDEX "PhoneVariant_discountId_idx" ON "PhoneVariant"("discountId");

-- CreateIndex
CREATE INDEX "PhoneVariant_isActive_idx" ON "PhoneVariant"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PhoneVariant_newPhoneId_ram_storage_color_key" ON "PhoneVariant"("newPhoneId", "ram", "storage", "color");

-- CreateIndex
CREATE UNIQUE INDEX "PhoneSpec_newPhoneId_key" ON "PhoneSpec"("newPhoneId");

-- CreateIndex
CREATE INDEX "PhoneSpec_os_idx" ON "PhoneSpec"("os");

-- CreateIndex
CREATE INDEX "PhoneSpec_ram_storage_idx" ON "PhoneSpec"("ram", "storage");

-- CreateIndex
CREATE INDEX "PhoneSpec_frontCamera_rearCamera_idx" ON "PhoneSpec"("frontCamera", "rearCamera");

-- CreateIndex
CREATE INDEX "Sale_storeId_createdAt_idx" ON "Sale"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "Sale_inventoryType_inventoryId_idx" ON "Sale"("inventoryType", "inventoryId");

-- CreateIndex
CREATE INDEX "Sale_phoneVariantId_idx" ON "Sale"("phoneVariantId");

-- CreateIndex
CREATE INDEX "Sale_discountId_idx" ON "Sale"("discountId");

-- CreateIndex
CREATE INDEX "Sale_paymentMethod_idx" ON "Sale"("paymentMethod");

-- CreateIndex
CREATE INDEX "Sale_status_idx" ON "Sale"("status");

-- CreateIndex
CREATE INDEX "Sale_isActive_idx" ON "Sale"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "OtherInventorySpec_otherInventoryId_key" ON "OtherInventorySpec"("otherInventoryId");

-- CreateIndex
CREATE INDEX "Discount_discountType_idx" ON "Discount"("discountType");

-- CreateIndex
CREATE INDEX "Discount_discountCardType_idx" ON "Discount"("discountCardType");

-- CreateIndex
CREATE UNIQUE INDEX "OldPhone_imei_key" ON "OldPhone"("imei");

-- CreateIndex
CREATE INDEX "OldPhone_brand_model_color_idx" ON "OldPhone"("brand", "model", "color");

-- CreateIndex
CREATE INDEX "OldPhone_storeId_idx" ON "OldPhone"("storeId");

-- CreateIndex
CREATE INDEX "OldPhone_isActive_idx" ON "OldPhone"("isActive");

-- CreateIndex
CREATE INDEX "OldPhone_storeId_isActive_idx" ON "OldPhone"("storeId", "isActive");

-- CreateIndex
CREATE INDEX "OldPhone_purchaseStatus_idx" ON "OldPhone"("purchaseStatus");

-- CreateIndex
CREATE INDEX "OldPhone_isPurchased_idx" ON "OldPhone"("isPurchased");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_phoneNumber_key" ON "Customer"("phoneNumber");

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");

-- CreateIndex
CREATE INDEX "Customer_role_idx" ON "Customer"("role");

-- CreateIndex
CREATE INDEX "Customer_city_idx" ON "Customer"("city");

-- CreateIndex
CREATE INDEX "Customer_tags_idx" ON "Customer"("tags");

-- CreateIndex
CREATE INDEX "Customer_isActive_idx" ON "Customer"("isActive");

-- CreateIndex
CREATE INDEX "Customer_phoneNumber_isActive_idx" ON "Customer"("phoneNumber", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerIdentity_customerId_key" ON "CustomerIdentity"("customerId");

-- CreateIndex
CREATE INDEX "CustomerIdentity_customerId_idx" ON "CustomerIdentity"("customerId");

-- CreateIndex
CREATE INDEX "CustomerIdentity_isActive_idx" ON "CustomerIdentity"("isActive");

-- CreateIndex
CREATE INDEX "OtherInventory_type_brand_model_idx" ON "OtherInventory"("type", "brand", "model");

-- CreateIndex
CREATE INDEX "OtherInventory_storeId_idx" ON "OtherInventory"("storeId");

-- CreateIndex
CREATE INDEX "OtherInventory_discountId_idx" ON "OtherInventory"("discountId");

-- CreateIndex
CREATE INDEX "OtherInventory_isActive_idx" ON "OtherInventory"("isActive");

-- CreateIndex
CREATE INDEX "OtherInventory_storeId_type_isActive_idx" ON "OtherInventory"("storeId", "type", "isActive");

-- CreateIndex
CREATE INDEX "DiscountRequest_storeId_status_createdAt_idx" ON "DiscountRequest"("storeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscountRequest_employeeId_status_createdAt_idx" ON "DiscountRequest"("employeeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscountRequest_inventoryType_inventoryId_phoneVariantId_st_idx" ON "DiscountRequest"("inventoryType", "inventoryId", "phoneVariantId", "status");

-- CreateIndex
CREATE INDEX "DiscountRequest_discountId_idx" ON "DiscountRequest"("discountId");

-- CreateIndex
CREATE INDEX "DiscountRequest_storeId_idx" ON "DiscountRequest"("storeId");

-- CreateIndex
CREATE INDEX "DiscountRequest_isActive_idx" ON "DiscountRequest"("isActive");

-- CreateIndex
CREATE INDEX "Lead_customerId_idx" ON "Lead"("customerId");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_brand_idx" ON "Lead"("brand");

-- CreateIndex
CREATE INDEX "Lead_model_idx" ON "Lead"("model");

-- CreateIndex
CREATE INDEX "Lead_inventoryId_idx" ON "Lead"("inventoryId");

-- CreateIndex
CREATE INDEX "Lead_inventoryType_idx" ON "Lead"("inventoryType");

-- CreateIndex
CREATE INDEX "Lead_phoneVariantId_idx" ON "Lead"("phoneVariantId");

-- CreateIndex
CREATE INDEX "Lead_isActive_idx" ON "Lead"("isActive");

-- CreateIndex
CREATE INDEX "FollowUp_customerId_idx" ON "FollowUp"("customerId");

-- CreateIndex
CREATE INDEX "FollowUp_leadId_idx" ON "FollowUp"("leadId");

-- CreateIndex
CREATE INDEX "FollowUp_followUpDate_idx" ON "FollowUp"("followUpDate");

-- CreateIndex
CREATE INDEX "FollowUp_status_idx" ON "FollowUp"("status");

-- CreateIndex
CREATE INDEX "FollowUp_isActive_idx" ON "FollowUp"("isActive");

-- CreateIndex
CREATE INDEX "FollowUp_storeId_isActive_idx" ON "FollowUp"("storeId", "isActive");

-- CreateIndex
CREATE INDEX "Campaign_storeId_idx" ON "Campaign"("storeId");

-- CreateIndex
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

-- CreateIndex
CREATE INDEX "Campaign_scheduledAt_idx" ON "Campaign"("scheduledAt");

-- CreateIndex
CREATE INDEX "Campaign_isActive_idx" ON "Campaign"("isActive");

-- CreateIndex
CREATE INDEX "CampaignRecipient_campaignId_idx" ON "CampaignRecipient"("campaignId");

-- CreateIndex
CREATE INDEX "CampaignRecipient_customerId_idx" ON "CampaignRecipient"("customerId");

-- CreateIndex
CREATE INDEX "CampaignRecipient_storeId_idx" ON "CampaignRecipient"("storeId");

-- CreateIndex
CREATE INDEX "CampaignRecipient_deliveryStatus_idx" ON "CampaignRecipient"("deliveryStatus");

-- CreateIndex
CREATE INDEX "CampaignRecipient_isActive_idx" ON "CampaignRecipient"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignRecipient_campaignId_customerId_key" ON "CampaignRecipient"("campaignId", "customerId");

-- CreateIndex
CREATE INDEX "CustomerActivity_customerId_idx" ON "CustomerActivity"("customerId");

-- CreateIndex
CREATE INDEX "CustomerActivity_activityType_idx" ON "CustomerActivity"("activityType");

-- CreateIndex
CREATE INDEX "CustomerActivity_isActive_idx" ON "CustomerActivity"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppMessageLog_messageId_key" ON "WhatsAppMessageLog"("messageId");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_campaignId_idx" ON "WhatsAppMessageLog"("campaignId");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_customerId_idx" ON "WhatsAppMessageLog"("customerId");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_storeId_idx" ON "WhatsAppMessageLog"("storeId");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_messageId_idx" ON "WhatsAppMessageLog"("messageId");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_status_idx" ON "WhatsAppMessageLog"("status");

-- CreateIndex
CREATE INDEX "WhatsAppMessageLog_createdAt_idx" ON "WhatsAppMessageLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MessageTemplate_name_key" ON "MessageTemplate"("name");

-- CreateIndex
CREATE UNIQUE INDEX "MessageTemplate_whatsappTemplateName_key" ON "MessageTemplate"("whatsappTemplateName");

-- CreateIndex
CREATE INDEX "MessageTemplate_type_idx" ON "MessageTemplate"("type");

-- CreateIndex
CREATE INDEX "MessageTemplate_category_idx" ON "MessageTemplate"("category");

-- CreateIndex
CREATE INDEX "MessageTemplate_whatsappStatus_idx" ON "MessageTemplate"("whatsappStatus");

-- CreateIndex
CREATE INDEX "MessageTemplate_storeId_idx" ON "MessageTemplate"("storeId");

-- CreateIndex
CREATE INDEX "MessageTemplate_isActive_idx" ON "MessageTemplate"("isActive");

-- CreateIndex
CREATE INDEX "ScheduledNotification_sendAt_idx" ON "ScheduledNotification"("sendAt");

-- CreateIndex
CREATE INDEX "ScheduledNotification_status_idx" ON "ScheduledNotification"("status");

-- CreateIndex
CREATE INDEX "ScheduledNotification_followUpId_idx" ON "ScheduledNotification"("followUpId");

-- CreateIndex
CREATE INDEX "ScheduledNotification_isActive_idx" ON "ScheduledNotification"("isActive");

-- CreateIndex
CREATE INDEX "Notification_userId_idx" ON "Notification"("userId");

-- CreateIndex
CREATE INDEX "Notification_type_idx" ON "Notification"("type");

-- CreateIndex
CREATE INDEX "Notification_entity_entityId_idx" ON "Notification"("entity", "entityId");

-- CreateIndex
CREATE INDEX "Notification_isActive_idx" ON "Notification"("isActive");

-- CreateIndex
CREATE INDEX "NotificationEvent_eventType_idx" ON "NotificationEvent"("eventType");

-- CreateIndex
CREATE INDEX "NotificationEvent_entity_entityId_idx" ON "NotificationEvent"("entity", "entityId");

-- CreateIndex
CREATE INDEX "NotificationEvent_processed_idx" ON "NotificationEvent"("processed");

-- CreateIndex
CREATE INDEX "NotificationDelivery_notificationId_idx" ON "NotificationDelivery"("notificationId");

-- CreateIndex
CREATE UNIQUE INDEX "UserDevice_token_key" ON "UserDevice"("token");

-- CreateIndex
CREATE INDEX "UserDevice_userId_isActive_idx" ON "UserDevice"("userId", "isActive");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_storeId_idx" ON "AuditLog"("storeId");

-- CreateIndex
CREATE INDEX "AuditLog_priority_idx" ON "AuditLog"("priority");

-- CreateIndex
CREATE INDEX "RawInventory_branchRef_itemCode_idx" ON "RawInventory"("branchRef", "itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "RawInventory_itemID_branchRef_key" ON "RawInventory"("itemID", "branchRef");

-- CreateIndex
CREATE INDEX "RawSales_entryTime_branchRef_idx" ON "RawSales"("entryTime", "branchRef");

-- CreateIndex
CREATE INDEX "RawSales_itemCode_branchRef_idx" ON "RawSales"("itemCode", "branchRef");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_baseVariantId_fkey" FOREIGN KEY ("baseVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewPhone" ADD CONSTRAINT "NewPhone_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneVariant" ADD CONSTRAINT "PhoneVariant_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneVariant" ADD CONSTRAINT "PhoneVariant_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhoneSpec" ADD CONSTRAINT "PhoneSpec_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventorySpec" ADD CONSTRAINT "OtherInventorySpec_otherInventoryId_fkey" FOREIGN KEY ("otherInventoryId") REFERENCES "OtherInventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhone" ADD CONSTRAINT "OldPhone_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhone" ADD CONSTRAINT "OldPhone_boughtById_fkey" FOREIGN KEY ("boughtById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhone" ADD CONSTRAINT "OldPhone_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldPhone" ADD CONSTRAINT "OldPhone_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerIdentity" ADD CONSTRAINT "CustomerIdentity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherInventory" ADD CONSTRAINT "OtherInventory_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_discountId_fkey" FOREIGN KEY ("discountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscountRequest" ADD CONSTRAINT "DiscountRequest_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_newPhoneId_fkey" FOREIGN KEY ("newPhoneId") REFERENCES "NewPhone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_otherInventoryId_fkey" FOREIGN KEY ("otherInventoryId") REFERENCES "OtherInventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_phoneVariantId_fkey" FOREIGN KEY ("phoneVariantId") REFERENCES "PhoneVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_messageTemplateId_fkey" FOREIGN KEY ("messageTemplateId") REFERENCES "MessageTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecipient" ADD CONSTRAINT "CampaignRecipient_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecipient" ADD CONSTRAINT "CampaignRecipient_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRecipient" ADD CONSTRAINT "CampaignRecipient_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerActivity" ADD CONSTRAINT "CustomerActivity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessageLog" ADD CONSTRAINT "WhatsAppMessageLog_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessageLog" ADD CONSTRAINT "WhatsAppMessageLog_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppMessageLog" ADD CONSTRAINT "WhatsAppMessageLog_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledNotification" ADD CONSTRAINT "ScheduledNotification_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledNotification" ADD CONSTRAINT "ScheduledNotification_followUpId_fkey" FOREIGN KEY ("followUpId") REFERENCES "FollowUp"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledNotification" ADD CONSTRAINT "ScheduledNotification_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "MessageTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledNotification" ADD CONSTRAINT "ScheduledNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserDevice" ADD CONSTRAINT "UserDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

