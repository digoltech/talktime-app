export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export type Campaign = {
  id: number;
  title: string;
  message: string;
  offerLink?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  status: CampaignStatus | string;
  sentToCount: number;
  deliveredCount: number;
  failedCount: number;
  readCount: number;
  storeId?: number | null;
  createdAt: string;
  updatedAt: string;
  scheduledAt?: string | null;
  sentAt?: string | null;
  createdBy?: { id: number; name: string };
  messageTemplate?: {
    id: number;
    name: string;
    displayName: string;
    whatsappStatus?: string | null;
    whatsappTemplateName?: string | null;
  } | null;
  _count?: { recipients: number };
  recipients?: {
    id: number;
    status: string;
    deliveryStatus?: string;
    sentAt?: string | null;
    deliveredAt?: string | null;
    readAt?: string | null;
    failureReason?: string | null;
    customer: {
      id: number;
      name: string;
      phoneNumber: string;
      city?: string | null;
      preferredPaymentMethod?: string | null;
      preferredPaymentBank?: string | null;
      leads?: {
        id: number;
        pipelineStage?: string | null;
        leadSource?: string | null;
        brand?: string | null;
        model?: string | null;
        color?: string | null;
        budgetMin?: number | null;
        budgetMax?: number | null;
      }[];
    };
  }[];
};

export type CreateCampaignInput = {
  title: string;
  message: string;
  offerLink?: string | null;
  mediaUrl?: string | null;
  mediaType?: 'IMAGE' | 'VIDEO' | 'AUDIO' | null;
  templateId?: number;
};

export type CampaignFilter = {
  audienceType?: 'ALL' | 'EXISTING_CUSTOMERS' | 'NEW_LEADS';
  cities?: string[];
  states?: string[];
  pinCodes?: string[];
  districts?: string[];
  customerRoles?: ('CUSTOMER' | 'DEALER')[];
  preferredPaymentMethods?: ('CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'CASH' | 'NET_BANKING' | 'EMI' | 'OTHER')[];
  preferredPaymentBanks?: string[];
  tags?: string[];
  hasEmail?: boolean;
  hasPurchased?: boolean;
  purchasedAfter?: string;
  purchasedBefore?: string;
  minTotalSpent?: number;
  maxTotalSpent?: number;
  purchasedBrands?: string[];
  purchasedCategories?: string[];
  minPurchaseCount?: number;
  maxPurchaseCount?: number;
  lastInteractionAfter?: string;
  lastInteractionBefore?: string;
  hasLead?: boolean;
  leadStatuses?: string[];
  leadBrands?: string[];
  leadModels?: string[];
  leadColors?: string[];
  minLeadBudget?: number;
  maxLeadBudget?: number;
  hasFollowUp?: boolean;
  excludeCampaignIds?: number[];
  receivedCampaignIds?: number[];
  storeIds?: number[];
  limit?: number;
  offset?: number;
};

export type CampaignSegmentRecommendation = {
  segmentName: string;
  criteria: CampaignFilter;
  estimatedReach: number;
  recentConversionRate: number;
  confidence: number;
  recommendedUseCase: string;
};
