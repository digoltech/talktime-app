import type { Ionicons } from '@expo/vector-icons';

export type AppRole = 'ADMIN' | 'EMPLOYEE' | 'STORE_MANAGER' | string | null | undefined;

export interface RawNotification {
  id: number;
  read?: boolean;
  isRead?: boolean;
  createdAt?: string;
  type?: string | null;
  title?: string | null;
  entity?: string | null;
  readAt?: string | null;
  message?: string | null;
  entityId?: number | null;
  priority?: string | null;
}

export interface PresentedNotification {
  title: string;
  subtitle: string;
  reasonTag: string;
  route: string | null;
  icon: keyof typeof Ionicons.glyphMap;
  category: 'approval' | 'followup' | 'inventory' | 'sale' | 'system' | 'tradein';
}

const isManagerOrOwner = (role: AppRole) => role === 'ADMIN' || role === 'STORE_MANAGER';

const roleLabel = (role: AppRole) => (role === 'ADMIN' ? 'Owner' : role === 'STORE_MANAGER' ? 'Manager' : 'Staff');

const humanizeMessage = (text: string) =>
  text.replace(/\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/g, token => {
    const words = token.toLowerCase().split('_');
    return words.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
  });

export const isNotificationUnread = (n: RawNotification) => !(n.read || n.isRead || n.readAt);

export const isApprovalNotification = (n: RawNotification) =>
  /DISCOUNT|APPROV|OLD_PHONE_ADDED|OLD_PHONE_PRICE_REQUEST/i.test(`${n.type ?? ''} ${n.title ?? ''}`);

export function presentNotification(n: RawNotification, role: AppRole): PresentedNotification {
  const type = String(n.type || '').toUpperCase();
  const entity = String(n.entity || '');
  const entityId = n.entityId ? Number(n.entityId) : null;
  const manager = isManagerOrOwner(role);
  const rawTitle = String(n.title || 'Notification').trim();
  const rawMsg = humanizeMessage(String(n.message || '').trim());
  const discountBase = role === 'ADMIN' ? '/(tabs)/admin-home/discountRequest' : '/(tabs)/sales/discountRequest';

  // 1. Discount Requests
  if (type.includes('DISCOUNT') || entity === 'DiscountRequest') {
    const route = entityId ? `${discountBase}/DiscountRequestProfile?id=${entityId}` : discountBase;
    if (type === 'DISCOUNT_REQUEST') {
      return {
        category: 'approval',
        icon: 'pricetag-outline',
        reasonTag: manager ? `${roleLabel(role)} action` : 'Discount',
        route,
        subtitle:
          rawMsg || (manager ? 'Staff requested a price discount for a customer.' : 'Sent to manager for review.'),
        title: manager ? 'Discount needed to approve' : 'Discount request sent',
      };
    }
    if (type === 'DISCOUNT_APPROVED') {
      return {
        category: 'approval',
        icon: 'checkmark-circle-outline',
        reasonTag: 'Approved',
        route,
        subtitle: rawMsg || 'Discount approved. Ready to apply in bill.',
        title: manager ? 'Discount approved' : 'Your discount was approved',
      };
    }
    if (type === 'DISCOUNT_MODIFIED') {
      return {
        category: 'approval',
        icon: 'swap-horizontal-outline',
        reasonTag: 'Counter-offer',
        route,
        subtitle: rawMsg || 'Manager offered a different final price.',
        title: manager ? 'Discount price updated' : 'Manager offered a new price',
      };
    }
    if (type === 'DISCOUNT_REJECTED') {
      return {
        category: 'approval',
        icon: 'close-circle-outline',
        reasonTag: 'Declined',
        route,
        subtitle: rawMsg || 'Discount request was declined.',
        title: manager ? 'Discount declined' : 'Discount request declined',
      };
    }
    return {
      category: 'approval',
      icon: 'pricetag-outline',
      reasonTag: 'Discount',
      route,
      subtitle: rawMsg || 'Tap to view discount request.',
      title: rawTitle,
    };
  }

  // 2. Old Phone Trade-In
  if (type.includes('OLD_PHONE') || entity === 'OldPhone') {
    const route = entityId ? `/(tabs)/oldPhone/OldPhoneProfile?id=${entityId}` : '/(tabs)/oldPhone';
    if (type === 'OLD_PHONE_ADDED' || type === 'OLD_PHONE_PRICE_REQUEST') {
      return {
        category: 'tradein',
        icon: 'phone-portrait-outline',
        reasonTag: manager ? `${roleLabel(role)} pricing` : 'Trade-in',
        route,
        subtitle: rawMsg || (manager ? 'Review photos and set buying price range.' : 'Submitted for manager pricing.'),
        title: manager ? 'Old phone needed to approve' : 'Old phone sent for pricing',
      };
    }
    if (type === 'OLD_PHONE_PRICE_ASSIGNED') {
      return {
        category: 'tradein',
        icon: 'cash-outline',
        reasonTag: 'Price ready',
        route,
        subtitle: rawMsg || 'Manager set the allowed buying range.',
        title: manager ? 'Buying price assigned' : 'Old phone price ready',
      };
    }
    if (type === 'OLD_PHONE_PURCHASE_APPROVED') {
      return {
        category: 'tradein',
        icon: 'checkmark-done-outline',
        reasonTag: 'Bought',
        route: null,
        subtitle: rawMsg || 'Old phone purchased and added to stock.',
        title: 'Old phone bought',
      };
    }
    if (type === 'OLD_PHONE_PURCHASE_REJECTED') {
      return {
        category: 'tradein',
        icon: 'close-circle-outline',
        reasonTag: 'Rejected',
        route: null,
        subtitle: rawMsg || 'Old phone trade-in was rejected.',
        title: 'Old phone trade-in rejected',
      };
    }
    return {
      category: 'tradein',
      icon: 'repeat-outline',
      reasonTag: 'Trade-in',
      route,
      subtitle: rawMsg || 'Tap to view old phone details.',
      title: rawTitle,
    };
  }

  // 3. New Phone / Inventory
  if (type.includes('NEW_PHONE') || type.includes('INVENTORY') || entity === 'NewPhone') {
    const route = entityId ? `/(tabs)/newPhone/NewPhoneProfile?id=${entityId}` : '/(tabs)/newPhone';
    return {
      category: 'inventory',
      icon: 'cube-outline',
      reasonTag: 'Stock',
      route,
      subtitle: rawMsg || 'Tap to view phone inventory.',
      title: manager ? 'New stock added' : rawTitle,
    };
  }

  // 4. Follow-ups & Leads
  if (type.includes('FOLLOW_UP') || entity === 'FollowUp') {
    const isMissed = type.includes('MISSED') || type.includes('OVERDUE');
    return {
      category: 'followup',
      icon: isMissed ? 'alert-circle-outline' : 'time-outline',
      reasonTag: isMissed ? 'Overdue' : 'Follow-up',
      route: '/(tabs)/sales/followups',
      subtitle: rawMsg || 'Tap to open today’s follow-ups.',
      title: isMissed ? (manager ? 'Team follow-up missed' : 'Follow-up overdue') : 'Follow-up reminder',
    };
  }

  if (type.includes('LEAD') || entity === 'Lead') {
    return {
      category: 'followup',
      icon: 'person-add-outline',
      reasonTag: 'Lead',
      route: entityId ? `/(tabs)/crm/leads/LeadProfile?id=${entityId}` : '/(tabs)/crm/leads',
      subtitle: rawMsg || 'Tap to view lead details.',
      title: manager ? 'New customer lead' : 'Lead assigned',
    };
  }

  // 5. Sales & Customers
  if (type.includes('SALE') || entity === 'Sale') {
    return {
      category: 'sale',
      icon: 'receipt-outline',
      reasonTag: 'Bill',
      route: entityId ? `/(tabs)/sales/SaleProfile?id=${entityId}` : '/(tabs)/sales',
      subtitle: rawMsg || 'Tap to view bill details.',
      title: manager ? 'Sale completed' : 'Bill recorded',
    };
  }

  if (entity === 'Customer') {
    return {
      category: 'followup',
      icon: 'people-outline',
      reasonTag: 'Customer',
      route: entityId ? `/(tabs)/customers/CustomerProfile?id=${entityId}` : '/(tabs)/customers',
      subtitle: rawMsg || 'Tap to open customer profile.',
      title: rawTitle,
    };
  }

  // 6. Exports & Tasks
  if (type.includes('EXPORT') || entity === 'ExportJob') {
    return {
      category: 'system',
      icon: 'download-outline',
      reasonTag: 'Export',
      route: '/(tabs)/settings/export-jobs',
      subtitle: rawMsg || 'Tap to view export job status.',
      title: type === 'EXPORT_JOB_FAILED' ? 'Export failed' : 'Export ready',
    };
  }

  if (entity === 'Task' || type.includes('TASK')) {
    const taskRoute =
      role === 'STORE_MANAGER'
        ? '/(tabs)/manager-home/Tasks'
        : role === 'ADMIN'
          ? '/(tabs)/admin-home/Tasks'
          : '/(tabs)/settings/action-center';
    return {
      category: 'system',
      icon: 'checkbox-outline',
      reasonTag: 'Task',
      route: taskRoute,
      subtitle: rawMsg || 'Tap to view assigned task.',
      title: rawTitle,
    };
  }

  if (entity === 'CustomerJourney' || /retention|journey|feedback_request/i.test(`${rawTitle} ${rawMsg}`)) {
    return {
      category: 'followup',
      icon: 'chatbubble-ellipses-outline',
      reasonTag: 'Retention',
      route: '/(tabs)/customers',
      subtitle: rawMsg || 'Customer follow-up is due.',
      title: 'Customer feedback due',
    };
  }

  return {
    category: 'system',
    icon: 'notifications-outline',
    reasonTag: 'Update',
    route: null,
    subtitle: rawMsg || 'Status update.',
    title: rawTitle,
  };
}
