import { NotificationType } from '../../utils/constants';

// Define which notification types should trigger push notifications
export const PUSH_ELIGIBLE_TYPES = new Set([
  NotificationType.DISCOUNT_REQUEST,
  NotificationType.DISCOUNT_APPROVED,
  NotificationType.DISCOUNT_REJECTED,
  NotificationType.DISCOUNT_MODIFIED,
  NotificationType.FOLLOW_UP_ASSIGNED,
  NotificationType.FOLLOW_UP_REMINDER,
  NotificationType.FOLLOW_UP_OVERDUE,
  NotificationType.FOLLOW_UP_MISSED,
  NotificationType.SALE_COMPLETED,
  NotificationType.OLD_PHONE_PRICE_REQUEST,
  NotificationType.OLD_PHONE_SALE_REQUEST,
  NotificationType.NEW_INVENTORY_ADDED,
]);
