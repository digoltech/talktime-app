import { EventType } from './eventTypes';

export interface EventPayloadMap {
  [EventType.DISCOUNT_REQUEST_CREATED]: {
    discountRequestId: number;
    storeId: number;
    employeeId: number;
  };

  [EventType.DISCOUNT_REQUEST_UPDATED]: {
    discountRequestId: number;
    storeId: number;
    status: string;
    decidedById?: number;
  };

  [EventType.OLD_PHONE_PRICE_REQUESTED]: {
    oldPhoneId: number;
    storeId: number;
    requestedById: number;
  };

  [EventType.OLD_PHONE_SALE_REQUESTED]: {
    oldPhoneId: number;
    storeId: number;
    requestedById: number;
  };

  [EventType.FOLLOW_UP_CREATED]: {
    followUpId: number;
    assignedToId?: number;
    storeId: number;
  };

  [EventType.FOLLOW_UP_OVERDUE]: {
    followUpId: number;
    assignedToId: number;
    storeId: number;
  };

  [EventType.SALE_COMPLETED]: {
    saleId: number;
    storeId: number;
    employeeId?: number;
  };

  [EventType.INVENTORY_ADDED]: {
    inventoryType: string;
    inventoryId: number;
    storeId: number;
  };
}
