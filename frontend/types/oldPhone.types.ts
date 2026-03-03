// types/oldPhone.types.ts

/** =========================
 *  Server (DB/API) entities
 *  ========================= */
export interface OldPhone {
  id: number;
  imei: string | null;
  brand: string;
  model: string;
  color: string | null;
  storage: string | null;
  ram: string | null;
  condition: string | null;
  photos: string[];
  cashifyForm1: string | null; // persisted as JSON string on server
  cashifyForm2: string | null; // persisted as JSON string on server
  cashifyForm3: string | null; // persisted as JSON string on server
  cashifyForm4: string | null; // persisted as JSON string on server
  cashifyPrice: number | null;
  accessories: string | null; // persisted as JSON string on server
  basePrice: number | null;
  pricingMin: number | null;
  pricingMax: number | null;
  finalPurchasePrice: number;
  purchaseReceipt: string | null;
  paymentProof: string | null;
  purchaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  isPurchased: boolean;
  purchasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
  boughtBy: { id: number; name: string } | null;
  customer: { id: number; name: string } | null;
  comment: string | null;
}

export interface CashifyForm1Data {
  brand: string;
  series: string;
  variant: { ram: string; storage: string };
  color: string;
}

export interface CashifyForm2Data {
  calls: boolean;
  touch: boolean;
  originalScreen: boolean;
}

export interface CashifyForm3Data {
  screenCracked?: { option: string };
  linesSpots?: { deadPixels: string; lines: string; discoloration: string };
  scratchesDents?: { scratches: string; dents: string };
  panelMissing?: { panelCondition: string; bentScreen: string };
}

export type CashifyForm4Data = Record<string, boolean>;

export interface AccessoriesData {
  charger: boolean;
  usb: boolean;
  box: boolean;
}

/**
 * The shape used by your React UI across steps.
 * (This replaces the old "simple" UI type where cashifyForm* were strings.)
 */
export interface OldPhoneFormData {
  imei?: string;
  brand: string;
  model: string;
  color?: string;
  storage?: string;
  ram?: string;
  condition?: string;
  photos: string[];

  // forms
  cashifyForm1?: CashifyForm1Data;
  cashifyForm2?: CashifyForm2Data;
  cashifyForm3?: CashifyForm3Data;
  cashifyForm4?: CashifyForm4Data;

  cashifyPrice?: string; // input as string; convert at submit
  customerId?: string; // input as string; convert at submit
  accessories?: AccessoriesData;

  basePrice?: string; // input as string; convert at submit
  purchaseReceipt?: string[] | string; // input as array or single string; convert at submit
  paymentProof?: string;
  storeId: string; // input as string; convert at submit
}

/** =========================
 *  Payload helpers (optional)
 *  ========================= */

/**
 * If your API wants objects for forms, keep them as-is.
 * If your API wants JSON strings for forms, enable stringify flags.
 */
export type OldPhoneApiPayload = {
  // primitives
  imei?: string;
  brand: string;
  model: string;
  color?: string;
  storage?: string;
  ram?: string;
  condition?: string;
  photos: string[];

  // forms
  cashifyForm1?: CashifyForm1Data | string;
  cashifyForm2?: CashifyForm2Data | string;
  cashifyForm3?: CashifyForm3Data | string;
  cashifyForm4?: CashifyForm4Data | string;
  accessories?: AccessoriesData | string;

  // numerics
  cashifyPrice?: number;
  customerId?: number;
  basePrice?: number;
  storeId: number;

  purchaseReceipt?: string;
  paymentProof?: string;
};

export function toApiPayload(form: OldPhoneFormData, opts?: { stringifyNested?: boolean }): OldPhoneApiPayload {
  const s = !!opts?.stringifyNested;
  const sIf = <T>(v: T | undefined): T | string | undefined =>
    v == null ? undefined : s ? JSON.stringify(v) : (v as T);

  return {
    imei: form.imei || undefined,
    brand: form.brand,
    model: form.model,
    color: form.color || undefined,
    storage: form.storage || undefined,
    ram: form.ram || undefined,
    condition: form.condition || undefined,
    photos: form.photos ?? [],

    cashifyForm1: sIf(form.cashifyForm1),
    cashifyForm2: sIf(form.cashifyForm2),
    cashifyForm3: sIf(form.cashifyForm3),
    cashifyForm4: sIf(form.cashifyForm4),
    accessories: sIf(form.accessories),

    cashifyPrice: form.cashifyPrice ? Number(form.cashifyPrice) : undefined,
    customerId: form.customerId ? Number(form.customerId) : undefined,
    basePrice: form.basePrice ? Number(form.basePrice) : undefined,
    storeId: Number(form.storeId),

    purchaseReceipt: Array.isArray(form.purchaseReceipt)
      ? form.purchaseReceipt.find((uri) => !!uri?.trim())
      : form.purchaseReceipt || undefined,
    paymentProof: form.paymentProof || undefined,
  };
}
