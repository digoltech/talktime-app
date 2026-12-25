import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { DiscountStatus } from '@/types/discountRequest.types';
import { card, initials, ink, line, mask, muted, rupees, soft } from '@/components/sales/billKit';

export { card, initials, ink, line, mask, muted, rupees, soft };

export type DiscountBadgeTone = 'amber' | 'green' | 'red' | 'violet';

const BADGE_STYLES: Record<DiscountBadgeTone, { bg: string; dot: string; text: string }> = {
  amber: {
    bg: 'bg-[#FDF3E3] dark:bg-amber-950/60',
    dot: 'bg-[#D97706]',
    text: 'text-[#B45309] dark:text-amber-300',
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
  violet: {
    bg: 'bg-[#ECE9FF] dark:bg-violet-950/60',
    dot: 'bg-[#5B4BFF]',
    text: 'text-[#5B4BFF] dark:text-violet-300',
  },
};

export function DiscountBackButton({ isDark = false, onPress }: { isDark?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Back"
      accessibilityRole="button"
      onPress={onPress}
      style={soft}
      className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
    >
      <Feather name="chevron-left" size={20} color={isDark ? '#FFFFFF' : '#15121F'} />
    </Pressable>
  );
}

export function DiscountPillChip({
  active,
  equal = false,
  label,
  onPress,
}: {
  active: boolean;
  equal?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={active ? undefined : soft}
      className={`h-10 items-center justify-center rounded-full px-4 ${equal ? 'flex-1' : 'mr-2.5'} ${
        active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
      }`}
    >
      <Text numberOfLines={1} className={`text-[14px] font-bold ${active ? 'text-white' : ink}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DiscountStatusPill({ label, tone }: { label: string; tone: DiscountBadgeTone }) {
  const s = BADGE_STYLES[tone];
  return (
    <View className={`h-7 flex-row items-center rounded-full px-3 ${s.bg}`}>
      <View className={`mr-1.5 h-1.5 w-1.5 rounded-full ${s.dot}`} />
      <Text numberOfLines={1} className={`text-[12px] font-bold ${s.text}`}>
        {label}
      </Text>
    </View>
  );
}

export const getDiscountStatusBadge = (
  status: DiscountStatus | string,
  modifiedPrice?: number | null,
): { label: string; tone: DiscountBadgeTone } => {
  switch (String(status).toUpperCase()) {
    case DiscountStatus.APPROVED:
      return { label: 'Approved', tone: 'green' };
    case DiscountStatus.REJECTED:
      return { label: 'Rejected', tone: 'red' };
    case DiscountStatus.MODIFIED:
      return {
        label: modifiedPrice ? `${rupees(modifiedPrice)} offered` : 'Manager changed price',
        tone: 'violet',
      };
    case DiscountStatus.PENDING:
    default:
      return { label: 'Waiting', tone: 'amber' };
  }
};

export const formatDiscountPercent = (originalPrice: number, targetPrice: number) => {
  const orig = Number(originalPrice || 0);
  const target = Number(targetPrice || 0);
  if (orig <= 0 || target <= 0 || target >= orig) return { off: 0, pct: 0 };
  const off = orig - target;
  const pct = Math.round((off / orig) * 100);
  return { off, pct };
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

export const formatClockTime = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};
