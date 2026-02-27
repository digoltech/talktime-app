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
