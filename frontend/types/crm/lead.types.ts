export type LeadStatus =
  | 'NEW_LEAD'
  | 'CONTACTED'
  | 'INTERESTED'
  | 'QUALIFIED'
  | 'PROPOSAL_SENT'
  | 'WON'
  | 'LOST';

export type LeadSource =
  | 'WEBSITE_FORM'
  | 'WHATSAPP_MESSAGE'
  | 'INSTAGRAM_DM'
  | 'FACEBOOK_AD'
  | 'GOOGLE_LEADS'
  | 'FACEBOOK_META_LEADS'
  | 'PHONE_CALL'
  | 'WALK_IN_ENTRY'
  | 'REFERRAL';

export type PurchaseTimeline =
  | 'IMMEDIATE'
  | 'WITHIN_7_DAYS'
  | 'WITHIN_30_DAYS'
  | 'WITHIN_90_DAYS'
  | 'EXPLORING'
  | 'UNKNOWN';

export type InventoryType =
  | 'NEW_PHONE'
  | 'OLD_PHONE'
  | 'AIRBUDS'
  | 'CHARGER'
  | 'CASE'
  | 'SCREEN_PROTECTOR'
  | 'HEADPHONES'
  | 'SPEAKER'
  | 'POWER_BANK'
  | 'CABLE'
  | 'OTHER_INVENTORY';

export type PreferredPaymentMethod = 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'CASH' | 'NET_BANKING' | 'EMI' | 'OTHER';

export type Lead = {
  id: number;
  customerId: number;
  inventoryType?: InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;
  preferredPaymentMethod?: PreferredPaymentMethod | null;
  preferredPaymentBank?: string | null;
  brand?: string;
  model?: string;
  color?: string;
  status: LeadStatus | string;
  pipelineStage?: LeadStatus | string | null;
  leadSource?: LeadSource | string | null;
  ownerId?: number | null;
  owner?: {
    id: number;
    name: string;
    role?: string;
  } | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  budgetNotes?: string | null;
  winReason?: string | null;
  lossReason?: string | null;
  purchaseTimeline?: PurchaseTimeline | string | null;
  isDecisionMaker?: boolean | null;
  qualificationNotes?: string | null;
  contactedAt?: string | null;
  qualifiedAt?: string | null;
  proposalSentAt?: string | null;
  wonAt?: string | null;
  lostAt?: string | null;
  convertedToCustomerAt?: string | null;
  convertedById?: number | null;
  leadScore?: number | null;
  scoreUpdatedAt?: string | null;
  nextFollowUp?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: number;
    name: string;
    phoneNumber: string;
    city?: string | null;
    role?: string | null;
    convertedFromLeadAt?: string | null;
  };
  followUps?: { id: number; followUpDate: string; status: string; note?: string | null }[];
  activities?: {
    id: number;
    activityType: string;
    entity?: string | null;
    entityId?: number | null;
    description?: string | null;
    createdAt: string;
  }[];
};

export type LeadRecommendationAction =
  | 'CALL_NOW'
  | 'SEND_OFFER'
  | 'SCHEDULE_VISIT'
  | 'PRICE_DROP_ALERT'
  | 'NURTURE';

export type LeadRecommendationPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type LeadRecommendationStatus = 'OPEN' | 'ACTED' | 'DISMISSED' | 'EXPIRED';

export type LeadRecommendation = {
  id: number;
  leadId: number;
  recommendedAction: LeadRecommendationAction;
  priority: LeadRecommendationPriority;
  confidence: number;
  status: LeadRecommendationStatus;
  payload?: Record<string, unknown> | null;
  generatedAt: string;
  actedAt?: string | null;
};

export type LeadScoreSnapshot = {
  id: number;
  leadId: number;
  score: number;
  reasonCodes: string[];
  reasonBreakdown: {
    reasons?: { code: string; delta: number; description: string }[];
    [key: string]: unknown;
  };
  computedAt: string;
};

export type LeadIntelligence = {
  lead: {
    id: number;
    leadScore?: number | null;
    scoreUpdatedAt?: string | null;
    status: string;
  };
  snapshots: LeadScoreSnapshot[];
  recommendations: LeadRecommendation[];
  latestRecommendation?: LeadRecommendation | null;
};

export type LeadCustomerInput = {
  name: string;
  phoneNumber: string;
  email?: string;
  address?: string;
  city?: string;
};

export type CreateLeadInput = {
  customerId?: number;
  customer?: LeadCustomerInput;
  leadSource: LeadSource;
  pipelineStage?: LeadStatus;
  ownerId?: number;
  inventoryType?: InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;
  preferredPaymentMethod?: PreferredPaymentMethod;
  preferredPaymentBank?: string;
  brand?: string;
  model?: string;
  color?: string;
  budgetMin?: number;
  budgetMax?: number;
  budgetNotes?: string;
  winReason?: string;
  lossReason?: string;
  purchaseTimeline?: PurchaseTimeline;
  isDecisionMaker?: boolean;
  qualificationNotes?: string;
  note?: string;
  nextFollowUp?: string;
};

export type UpdateLeadInput = Partial<Omit<CreateLeadInput, 'customer' | 'ownerId'>> & {
  leadSource?: LeadSource;
  pipelineStage?: LeadStatus;
  ownerId?: number | null;
  winReason?: string | null;
  lossReason?: string | null;
  nextFollowUp?: string | null;
  preferredPaymentMethod?: PreferredPaymentMethod | null;
  preferredPaymentBank?: string | null;
};

export type LeadExportFormat = 'csv' | 'xlsx' | 'json';

export type LeadExportFilters = {
  status?: string;
  leadSource?: LeadSource | string;
  pipelineStage?: LeadStatus | string;
  ownerId?: number;
  inventoryType?: InventoryType;
  storeId?: number;
  preferredPaymentMethod?: PreferredPaymentMethod;
  followUpDue?: boolean;
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  isDecisionMaker?: boolean;
  purchaseTimeline?: PurchaseTimeline;
  budgetQualified?: boolean;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
};
