export type LeadStatus = 'PENDING' | 'INTERESTED' | 'NEGOTIATION' | 'WON' | 'LOST' | 'CLOSED' | 'CANCELLED';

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
  leadScore?: number | null;
  scoreUpdatedAt?: string | null;
  nextFollowUp?: string;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: number;
    name: string;
    phoneNumber: string;
    city?: string | null;
  };
  followUps?: { id: number; followUpDate: string; status: string; note?: string | null }[];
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

export type CreateLeadInput = {
  customerId: number;
  inventoryType?: InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;
  preferredPaymentMethod?: PreferredPaymentMethod;
  preferredPaymentBank?: string;
  brand?: string;
  model?: string;
  color?: string;
  note?: string;
  nextFollowUp?: string;
};

export type LeadExportFormat = 'csv' | 'xlsx' | 'json';

export type LeadExportFilters = {
  status?: string;
  inventoryType?: InventoryType;
  storeId?: number;
  preferredPaymentMethod?: PreferredPaymentMethod;
  followUpDue?: boolean;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
};
