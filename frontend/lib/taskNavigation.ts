import type { AdminTask } from '@/types/task.types';

export function getTaskTargetRoute(task: AdminTask): string | null {
  if (!task.relatedId || !task.relatedEntity) return null;

  switch (task.relatedEntity) {
    case 'DISCOUNT_REQUEST':
      return `/(tabs)/sales/discountRequest/DiscountRequestProfile?id=${task.relatedId}`;
    case 'OLD_PHONE':
      return `/(tabs)/oldPhone/OldPhoneProfile?id=${task.relatedId}`;
    case 'NEW_PHONE':
      return `/(tabs)/newPhone/NewPhoneProfile?id=${task.relatedId}`;
    default:
      return null;
  }
}
