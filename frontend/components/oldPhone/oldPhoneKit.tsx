import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { card, initials, ink, line, mask, muted, rupees, soft } from '@/components/sales/billKit';

export { card, initials, ink, line, mask, muted, rupees, soft };

export type OldPhoneBadgeTone = 'amber' | 'gray' | 'green' | 'red';

const BADGE_STYLES: Record<OldPhoneBadgeTone, { bg: string; dot: string; text: string }> = {
  amber: {
    bg: 'bg-[#FDF3E3] dark:bg-amber-950/60',
    dot: 'bg-[#D97706]',
    text: 'text-[#B45309] dark:text-amber-300',
  },
  gray: {
    bg: 'bg-[#F3F2F8] dark:bg-gray-800',
    dot: 'bg-[#6B6780]',
    text: 'text-[#6B6780] dark:text-gray-300',
  },
  green: {
    bg: 'bg-[#E8F8EE] dark:bg-emerald-950/60',
    dot: 'bg-[#16A34A]',
    text: 'text-[#15803D] dark:text-emerald-300',
  },
  red: {
    bg: 'bg-[#FDECEC] dark:bg-rose-950/60',
    dot: 'bg-[#DC2626]',
    text: 'text-[#D93025] dark:text-rose-300',
  },
};

export function OldPhoneCircleButton({
  accessibilityLabel,
  icon,
  iconColor,
  isDark = false,
  onPress,
}: {
  accessibilityLabel: string;
  icon: keyof typeof Feather.glyphMap;
  iconColor?: string;
  isDark?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={soft}
      className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
    >
      <Feather name={icon} size={20} color={iconColor ?? (isDark ? '#FFFFFF' : '#15121F')} />
    </Pressable>
  );
}

export function OldPhoneStatusPill({
  label,
  showDot = true,
  tone,
}: {
  label: string;
  showDot?: boolean;
  tone: OldPhoneBadgeTone;
}) {
  const s = BADGE_STYLES[tone];
  return (
    <View className={`h-7 flex-row items-center rounded-full px-3 ${s.bg}`}>
      {showDot && <View className={`mr-1.5 h-1.5 w-1.5 rounded-full ${s.dot}`} />}
      <Text numberOfLines={1} className={`text-[12px] font-bold ${s.text}`}>
        {label}
      </Text>
    </View>
  );
}

export const getOldPhoneStatus = (phone: {
  isPurchased?: boolean;
  pricingMax?: number | null;
  pricingMin?: number | null;
  purchaseStatus?: string | null;
}): { key: 'bought' | 'ready' | 'rejected' | 'waiting'; label: string; showDot: boolean; tone: OldPhoneBadgeTone } => {
  const status = String(phone.purchaseStatus || 'PENDING').toUpperCase();
  if (status === 'APPROVED' || phone.isPurchased) {
    return { key: 'bought', label: 'Bought', showDot: false, tone: 'gray' };
  }
  if (status === 'REJECTED') {
    return { key: 'rejected', label: 'Rejected', showDot: true, tone: 'red' };
  }
  if (Number(phone.pricingMin || 0) > 0 || Number(phone.pricingMax || 0) > 0) {
    return { key: 'ready', label: 'Price ready', showDot: true, tone: 'green' };
  }
  return { key: 'waiting', label: 'Waiting price', showDot: true, tone: 'amber' };
};

export const formatImeiMasked = (imei?: string | null) => {
  const clean = String(imei || '').replace(/\s+/g, '');
  if (!clean) return 'Not added';
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 2)} ${clean.slice(2, 6)} ... ${clean.slice(-4)}`;
};

export const formatReceiptCode = (id?: number | string | null, dateStr?: string | null) => {
  const d = dateStr ? new Date(dateStr) : new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const num = String(id ?? '0').padStart(4, '0');
  return `#OP-${yy}${mm}-${num}`;
};

export const formatLakhs = (amount: number) => {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)} L`;
  }
  return rupees(amount);
};

export const formatTimeAgo = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} d ago`;
};
