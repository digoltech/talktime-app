import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { card, initials, ink, line, mask, muted, rupees, shortRupees, soft } from '@/components/sales/billKit';

export { card, initials, ink, line, mask, muted, rupees, shortRupees, soft };

export type CustomerBadgeTone = 'amber' | 'green' | 'neutral' | 'red';

const BADGE_STYLES: Record<CustomerBadgeTone, { bg: string; text: string }> = {
  amber: { bg: 'bg-[#FDF3E3] dark:bg-amber-950/60', text: 'text-[#B45309] dark:text-amber-300' },
  green: { bg: 'bg-[#E8F8EE] dark:bg-emerald-950/60', text: 'text-[#1E8E4A] dark:text-emerald-300' },
  neutral: { bg: 'bg-[#EEEDF5] dark:bg-gray-800', text: 'text-[#6B6780] dark:text-gray-300' },
  red: { bg: 'bg-[#FDECEC] dark:bg-rose-950/60', text: 'text-[#D93025] dark:text-rose-300' },
};

export function CustomerAvatar({ name, size = 'sm' }: { name?: string; size?: 'lg' | 'sm' }) {
  const isLarge = size === 'lg';
  return (
    <View
      className={`items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60 ${
        isLarge ? 'h-[84px] w-[84px]' : 'h-11 w-11'
      }`}
    >
      <Text className={`font-extrabold text-[#5B4BFF] dark:text-violet-300 ${isLarge ? 'text-[28px]' : 'text-[15px]'}`}>
        {initials(name)}
      </Text>
    </View>
  );
}

export function CustomerCircleButton({
  color = '#15121F',
  icon,
  isDark = false,
  label,
  onPress,
}: {
  color?: string;
  icon: keyof typeof Feather.glyphMap;
  isDark?: boolean;
  label: string;
  onPress: () => void;
}) {
  const resolvedColor = isDark && color === '#15121F' ? '#FFFFFF' : color;
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={soft}
      className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
    >
      <Feather name={icon} size={20} color={resolvedColor} />
    </Pressable>
  );
}

export function CustomerFilterChip({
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
      className={`h-10 items-center justify-center rounded-full px-5 ${equal ? 'flex-1' : 'mr-2.5'} ${
        active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
      }`}
    >
      <Text numberOfLines={1} className={`text-[14px] font-bold ${active ? 'text-white' : ink}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function CustomerStatusBadge({ label, tone }: { label: string; tone: CustomerBadgeTone }) {
  const style = BADGE_STYLES[tone];
  return (
    <View className={`h-[26px] items-center justify-center rounded-full px-3 ${style.bg}`}>
      <Text className={`text-[12px] font-bold ${style.text}`}>{label}</Text>
    </View>
  );
}

export const formatBillCode = (id: number | string, createdAt?: string | null) => {
  const date = createdAt ? new Date(createdAt) : null;
  const padded = String(id).padStart(4, '0');
  if (!date || Number.isNaN(date.getTime())) {
    return `#TT-${padded}`;
  }
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `#TT-${yy}${mm}-${padded}`;
};

export const formatShortDate = (value?: string | null, includeYear = false) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
};

export const formatMonthYear = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
};

export const formatDayMonth = (value?: Date | string | null) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const relativeAgo = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return '1 d ago';
  if (days < 30) return `${days} d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} m ago`;
  const years = Math.floor(months / 12);
  return `${years} y ago`;
};

export const formatPhoneDisplay = (value?: string | null) => {
  const digits = (value || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return value || '';
};

export const formatSinceYear = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `since ${date.getFullYear()}`;
};
