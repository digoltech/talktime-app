export enum CustomerRole {
  CUSTOMER = 'CUSTOMER',
  DEALER = 'DEALER',
}

export type PreferredPaymentMethod =
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'UPI'
  | 'CASH'
  | 'NET_BANKING'
  | 'EMI'
  | 'OTHER';

export interface Customer {
  id: number;
  name: string;
  city: string;
  email: string;
  state: string;
  address: string;
  pinCode: string;
  country: string;
  district: string;
  createdAt: string;
  updatedAt: string;
  role: CustomerRole;
  phoneNumber: string;
  preferredPaymentMethod?: PreferredPaymentMethod | null;
  preferredPaymentBank?: string | null;
  convertedFromLeadAt?: string | null;
  hasOpenLead?: boolean;
  hasWonLead?: boolean;
  hasLostLead?: boolean;
  leadOwnerIds?: number[];
  lastActivityAt?: string | null;
  aadharCardNumber: string | null;
  panCardNumber: string | null;
  aadharCardImageUrl: string[] | null;
  panCardImageUrl: string[] | null;
}

export interface CustomerDetails extends Customer {
  lastInteraction?: string | null;
  activities?: {
    createdAt: string;
  }[];
  identity: {
    aadharNumber: string;
    panCardNumber: string;
    createdAt: string;
  } | null;
  leads: {
    id: number;
    inventoryType: string;
    inventoryId: number;
    brand: string;
    model: string;
    status: string;
    pipelineStage?: string | null;
    leadSource?: string | null;
    ownerId?: number | null;
    nextFollowUp?: string | null;
    createdAt: string;
  }[];
  sales: {
    id: number;
    totalPrice: number;
    paymentMethod: string;
    quantity: number;
    inventoryType: string;
    inventoryId: number;
    createdAt: string;
  }[];
}

/** Extended to include identity text + local image URIs (for upload) */
export interface CustomerFormData {
  name: string;
  city: string;
  email: string;
  state: string;
  address: string;
  pinCode: string;
  country: string;
  district: string;
  role: CustomerRole;
  phoneNumber: string;
  preferredPaymentMethod?: PreferredPaymentMethod;
  preferredPaymentBank?: string;

  // NEW
  aadharCardNumber?: string;
  panCardNumber?: string;
  /** Local device URIs before upload */
  aadharCardImageUris: string[];
  panCardImageUris: string[];
}
