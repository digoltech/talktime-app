import type { InventoryType } from '@/types/crm/lead.types';

export type OpsPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type ActionCenterItem = {
  id: string;
  type: string;
  entityType: string;
  entityId: number | string;
  title: string;
  message: string;
  priority: OpsPriority;
  dueAt?: string | null;
  cta: 'OPEN' | 'APPROVE' | 'RETRY' | 'SCHEDULE';
  storeId?: number | null;
  contactPhone?: string | null;
  owner?: {
    id?: number;
    name?: string;
  } | null;
  meta?: Record<string, unknown>;
};

export type OpsRules = {
  campaignDraftHours: number;
  discountApprovalHours: number;
  followUpEscalationMinutes: number;
  leadResponseHours: number;
  reservationExpiringHours: number;
  retentionDueHours: number;
  staleLeadHours: number;
};

export type Quote = {
  id: number;
  quoteNumber: string;
  customerId: number;
  leadId?: number | null;
  saleId?: number | null;
  storeId: number;
  status: 'DRAFT' | 'SENT' | 'VIEWED' | 'ACCEPTED' | 'EXPIRED' | 'CONVERTED' | string;
  unitPrice: number;
  quantity: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod?: string | null;
  paymentLink?: string | null;
  validUntil?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InventoryReservation = {
  id: number;
  customerId: number;
  leadId?: number | null;
  inventoryType: InventoryType;
  inventoryId: number;
  phoneVariantId?: number | null;
  status: 'ACTIVE' | 'EXPIRED' | 'CONVERTED' | 'CANCELLED' | string;
  reservedUntil: string;
  note?: string | null;
  convertedSaleId?: number | null;
  createdAt: string;
};

export type InventoryWaitlist = {
  id: number;
  customerId: number;
  leadId?: number | null;
  inventoryType?: InventoryType | null;
  brand?: string | null;
  model?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  note?: string | null;
  status: 'WAITING' | 'MATCHED' | 'FULFILLED' | 'CANCELLED' | string;
  matchedInventoryType?: InventoryType | null;
  matchedInventoryId?: number | null;
  matchedPhoneVariantId?: number | null;
  matchedAt?: string | null;
  createdAt: string;
};

export type CustomerJourney = {
  id: number;
  customerId: number;
  saleId?: number | null;
  storeId?: number | null;
  journeyType: string;
  status: string;
  scheduledFor?: string | null;
  completedAt?: string | null;
  createdAt: string;
};
