import { createContext, useContext, useMemo, useState } from 'react';

import type { SaleFormData, SaleLineItem, InventoryType, Discount } from '@/types/sale.types';

interface SaleFormContextType {
  saleSubtotal: number;
  resetForm: () => void;
  formData: SaleFormData;
  clearItems: () => void;
  purchaseSubtotal: number;
  lineItems: SaleLineItem[];
  removeItem: (inventoryId: string) => void;
  setFormData: (data: Partial<SaleFormData>) => void;
  updateItemQty: (inventoryId: string, qty: number) => void;
  updateItemSaleUnitPrice: (inventoryId: string, price: string) => void;
  updateItemDiscount: (inventoryId: string, discount?: Discount) => void;
  addOrToggleItems: (items: Omit<SaleLineItem, 'quantity'>[] | SaleLineItem[]) => void;
}

const SaleFormContext = createContext<SaleFormContextType | undefined>(undefined);

export const SaleFormProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [formData, setFormDataState] = useState<SaleFormData>({
    cardDetails: null,
    customerId: '',
    discountId: '',
    paymentMethod: '',
    upiId: '',
  });

  const [lineItems, setLineItems] = useState<SaleLineItem[]>([]);

  const setFormData = (data: Partial<SaleFormData>) => setFormDataState(prev => ({ ...prev, ...data }));

  const resetForm = () => {
    setFormDataState({ cardDetails: null, customerId: '', discountId: '', paymentMethod: '', upiId: '' });
    setLineItems([]);
  };

  const addOrToggleItems: SaleFormContextType['addOrToggleItems'] = incoming => {
    setLineItems(prev => {
      const next = [...prev];
      const arr = Array.isArray(incoming) ? incoming : [incoming];
      for (const item of arr as any[]) {
        const id = (item as SaleLineItem).id ?? (item as any).id;
        const existingIdx = next.findIndex(li => li.id === String(id));
        if (existingIdx >= 0) {
          next.splice(existingIdx, 1);
        } else {
          const base = item as Partial<SaleLineItem>;
          next.push({
            discount: undefined,
            id: String(base.id),
            name: base.name || 'Unknown',
            purchaseStatus: base.purchaseStatus ?? null,
            quantity: 1,
            stock: base.stock ?? null,
            storeId: base.storeId ?? null,
            storeName: base.storeName ?? null,
            type: base.type as InventoryType,
            phoneVariantId: base.phoneVariantId ?? null,
            unitFinalPurchasePrice: Number(base.unitFinalPurchasePrice || 0),
            unitSalePrice: base.unitSalePrice,
          });
        }
      }
      return next;
    });
  };

  const updateItemQty: SaleFormContextType['updateItemQty'] = (inventoryId, qty) => {
    setLineItems(prev =>
      prev.map(li => (li.id === inventoryId ? { ...li, quantity: Math.max(1, Math.floor(qty || 1)) } : li)),
    );
  };

  const updateItemSaleUnitPrice: SaleFormContextType['updateItemSaleUnitPrice'] = (inventoryId, price) => {
    const numeric = price.replace(/[^0-9]/g, '');
    setLineItems(prev =>
      prev.map(li => (li.id === inventoryId ? { ...li, unitSalePrice: numeric ? Number(numeric) : undefined } : li)),
    );
  };

  const updateItemDiscount: SaleFormContextType['updateItemDiscount'] = (inventoryId, discount?: Discount) => {
    setLineItems(prev => prev.map(li => (li.id === inventoryId ? { ...li, discount } : li)));
  };

  const removeItem: SaleFormContextType['removeItem'] = inventoryId => {
    setLineItems(prev => prev.filter(li => li.id !== inventoryId));
  };

  const clearItems = () => setLineItems([]);

  const { purchaseSubtotal, saleSubtotal } = useMemo(() => {
    const purchase = lineItems.reduce((acc, li) => acc + li.unitFinalPurchasePrice * li.quantity, 0);
    const sale = lineItems.reduce((acc, li) => {
      let price =
        li.type === 'NEW_PHONE'
          ? li.unitSalePrice ?? li.unitFinalPurchasePrice
          : li.unitSalePrice || 0;
      if (li.discount && ['APPROVED', 'MODIFIED'].includes(li.discount.status || '')) {
        const discVal = li.discount.companyDiscount || li.discount.shopDiscount || 0;
        if (li.discount.discountType === 'PERCENTAGE') {
          price *= 1 - discVal / 100;
        } else {
          price -= discVal;
        }
        price = Math.max(0, price);
      }
      return acc + price * li.quantity;
    }, 0);
    return { purchaseSubtotal: purchase, saleSubtotal: sale };
  }, [lineItems]);

  return (
    <SaleFormContext.Provider
      value={{
        addOrToggleItems,
        clearItems,
        formData,
        lineItems,
        purchaseSubtotal,
        removeItem,
        resetForm,
        saleSubtotal,
        setFormData,
        updateItemDiscount,
        updateItemQty,
        updateItemSaleUnitPrice,
      }}
    >
      {children}
    </SaleFormContext.Provider>
  );
};

export const useSaleForm = () => {
  const ctx = useContext(SaleFormContext);
  if (!ctx) throw new Error('useSaleForm must be used within a SaleFormProvider');
  return ctx;
};
