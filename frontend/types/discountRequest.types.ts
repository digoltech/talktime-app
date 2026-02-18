// types/discountRequest.types.ts

export enum InventoryType {
  NEW_PHONE = 'NEW_PHONE',
  OLD_PHONE = 'OLD_PHONE',
  OTHER_INVENTORY = 'OTHER_INVENTORY',
}

export enum DiscountStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  MODIFIED = 'MODIFIED',
}

export interface DiscountRequest {
  id: number;
  inventoryType: InventoryType;
  inventoryId: number;
  customerName?: string;
  originalPrice: number;
  requestedPrice: number;
  status: DiscountStatus;
  store: { id: number; name: string };
  employee: { id: number; name: string };
  createdAt: string;
}

export interface DiscountRequestDetails extends DiscountRequest {
  discountId?: number;
  adminComment?: string;
  modifiedPrice?: number;
  phoneVariantId?: number;
  phoneVariant?: { id: number; ram: string; storage: string; color: string };
  storeId: number;
  employeeId: number;
  updatedAt: string;
}

export interface DiscountRequestFormData {
  inventoryType: InventoryType;
  inventoryId: string;
  customerName?: string;
  originalPrice: string;
  requestedPrice: string;
  phoneVariantId?: string;
  storeId: string;
  discountId?: string;
}
