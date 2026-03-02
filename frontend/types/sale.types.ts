// sales/types/sale.types.ts

// --- Domain enums (kept as-is where possible) ---
export enum InventoryType {
  OLD_PHONE = 'OLD_PHONE',
  NEW_PHONE = 'NEW_PHONE',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  UPI = 'UPI',
}

export enum SaleStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

// --- Payment subtypes ---
export interface CardDetails {
  cvv: string;
  cardBank?: string;
  cardNumber: string; // UI validates as 12 digits currently
  expiryDate: string; // MM/YY
  cardHolderName?: string;
  cardType: 'VISA' | 'MASTERCARD' | 'RUPAY' | 'AMEX' | 'DISCOVER' | 'OTHER';
}

// --- Discounts (kept compatible with your API) ---
export interface Discount {
  requestId?: number;
  linkedDiscountId?: number;
  store?: any;
  createdAt?: string;
  employee?: any;
  originalPrice?: number;
  requestedPrice?: number;
  modifiedPrice?: number;
  phoneVariantId?: number;
  status: string;
  id: number;
  shopDiscount?: number;
  companyDiscount?: number;
  applicableTo: InventoryType[];
  discountType: 'FLAT' | 'PERCENTAGE';
}

// --- Inventory (generic), and Old Phone specifics ---
// Use `finalPurchasePrice` for OLD_PHONE lines (purchase price you paid for used device).
export interface Inventory {
  id: number;
  name: string;
  price: number; // For NEW/OTHER inventory (if/when added). For OLD_PHONE this is not used in UI.
  stock?: number;
}

export interface OldPhoneInventory {
  id: number;
  brand?: string;
  model?: string;
  color?: string;
  storage?: string;
  ram?: string;
  finalPurchasePrice: number; // <- primary unit price shown for OLD_PHONE
  stock?: number;
  store?: { id?: number; name?: string };
  purchaseStatus?: string;
}

// --- Multi-item cart line ---
export interface SaleLineItem {
  /** Inventory ID (string to simplify UI state) */
  id: string;
  /** Inventory type (currently OLD_PHONE) */
  type: InventoryType;

  /** Display name precomputed for UI (e.g., “iPhone 13 Blue 128GB 4GB”) */
  name: string;

  /** Quantity (>=1) */
  quantity: number;

  /** For OLD_PHONE: this is `finalPurchasePrice` per unit. */
  unitFinalPurchasePrice: number;

  /** Editable sale price per unit (required before submit) */
  unitSalePrice?: number;
  phoneVariantId?: string | null;

  /** Optional meta */
  stock?: number | null;
  storeId?: number | null;
  storeName?: string | null;
  discount?: Discount;
  purchaseStatus?: string | null;
}

// --- Cart-level form (customer + payment only) ---
export interface SaleFormData {
  customerId: string;
  paymentMethod: PaymentMethod | '';
  upiId: string;
  cardDetails: CardDetails | null;
  /** Optional future: link a cart-level discount ID */
  discountId?: string;
}

// --- Server Sale (single record) from your backend (kept) ---
export interface Sale {
  id: number;
  inventory: any;
  upiId?: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
  totalPrice: number; // line sale total
  status: SaleStatus;
  discount?: Discount;
  inventoryId: number;
  phoneVariantId?: number;
  cardDetails?: CardDetails;
  paymentMethod: PaymentMethod;
  inventoryType: InventoryType;
  store: { id: number; name: string };
  employee: { id: number; name: string };
  customer: { id: number; name: string; phoneNumber: string };
}

// --- Bulk create payloads (preferred new flow) ---
export interface BulkSaleItem {
  inventoryId: number;
  inventoryType: InventoryType;
  quantity: number;
  phoneVariantId?: number;
  discountId?: number;

  /** For OLD_PHONE we still send what we show: final purchase per unit (read-only on UI) */
  unitFinalPurchasePrice: number;

  /** Sale price per unit set by user */
  unitSalePrice: number;
}

export interface BulkSaleRequest {
  customerId: number;
  paymentMethod: PaymentMethod;
  upiId?: string | null;
  cardDetails?: CardDetails | null;
  items: BulkSaleItem[];
  totals?: {
    purchaseSubtotal: number; // Σ(unitFinalPurchasePrice * qty)
    saleSubtotal: number; // Σ(unitSalePrice * qty)
  };
}

export interface BulkSaleResponse {
  /** If the backend creates one order with child lines */
  orderId?: number;
  /** Or if it returns created single-sale rows (fallback flow) */
  sales?: Sale[];
}

// --- (Optional) for UI: computed totals shape ---
export interface CartTotals {
  purchaseSubtotal: number;
  saleSubtotal: number;
  net: number; // saleSubtotal - purchaseSubtotal
}
