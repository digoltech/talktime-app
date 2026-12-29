import { Feather } from '@expo/vector-icons';
import { Pressable, Switch, Text, View } from 'react-native';

import { card, initials, ink, line, mask, muted, rupees, soft } from '@/components/sales/billKit';

export { card, initials, ink, line, mask, muted, rupees, soft };

export function MoreCircleButton({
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

export function MoreHeader({
  isDark = false,
  onBack,
  right,
  title,
}: {
  isDark?: boolean;
  onBack: () => void;
  right?: React.ReactNode;
  title: string;
}) {
  return (
    <View className="flex-row items-center justify-between px-5 py-3">
      <MoreCircleButton accessibilityLabel="Back" icon="chevron-left" isDark={isDark} onPress={onBack} />
      <Text className={`text-[18px] font-extrabold ${ink}`}>{title}</Text>
      {right ? right : <View className="w-11" />}
    </View>
  );
}

export function MoreMenuRow({
  badge,
  badgeTone = 'violet',
  icon,
  iconBg = 'bg-[#EEECFF] dark:bg-violet-950/50',
  iconColor = '#5B4BFF',
  isFirst = false,
  onPress,
  subtitle,
  title,
}: {
  badge?: number | string;
  badgeTone?: 'amber' | 'red' | 'violet';
  icon: keyof typeof Feather.glyphMap;
  iconBg?: string;
  iconColor?: string;
  isFirst?: boolean;
  onPress: () => void;
  subtitle?: string;
  title: string;
}) {
  const badgeClasses =
    badgeTone === 'red'
      ? 'bg-[#FDECEC] text-[#D93025]'
      : badgeTone === 'amber'
        ? 'bg-[#FDF3E3] text-[#B45309]'
        : 'bg-[#EEECFF] text-[#5B4BFF]';

  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center px-4 py-3.5 ${isFirst ? '' : 'border-t border-gray-100 dark:border-gray-800'}`}
    >
      <View className={`mr-3.5 h-10 w-10 items-center justify-center rounded-full ${iconBg}`}>
        <Feather name={icon} size={18} color={iconColor} />
      </View>
      <View className="mr-2 min-w-0 flex-1">
        <Text numberOfLines={1} className={`text-[15px] font-bold ${ink}`}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${muted}`}>
            {subtitle}
          </Text>
        )}
      </View>
      {badge !== undefined && Number(badge) > 0 && (
        <View className={`mr-2 min-w-[26px] items-center rounded-full px-2 py-0.5 ${badgeClasses.split(' ')[0]}`}>
          <Text className={`text-[12px] font-bold ${badgeClasses.split(' ')[1]}`}>{badge}</Text>
        </View>
      )}
      <Feather name="chevron-right" size={16} color="#C3C0D0" />
    </Pressable>
  );
}

export function MoreSwitchRow({
  icon,
  iconBg = 'bg-[#EEECFF] dark:bg-violet-950/50',
  iconColor = '#5B4BFF',
  isFirst = false,
  onValueChange,
  subtitle,
  title,
  value,
}: {
  icon: keyof typeof Feather.glyphMap;
  iconBg?: string;
  iconColor?: string;
  isFirst?: boolean;
  onValueChange: (val: boolean) => void;
  subtitle?: string;
  title: string;
  value: boolean;
}) {
  return (
    <View
      className={`flex-row items-center px-4 py-3.5 ${isFirst ? '' : 'border-t border-gray-100 dark:border-gray-800'}`}
    >
      <View className={`mr-3.5 h-10 w-10 items-center justify-center rounded-full ${iconBg}`}>
        <Feather name={icon} size={18} color={iconColor} />
      </View>
      <View className="mr-3 min-w-0 flex-1">
        <Text numberOfLines={1} className={`text-[15px] font-bold ${ink}`}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${muted}`}>
            {subtitle}
          </Text>
        )}
      </View>
      <Switch
        trackColor={{ false: '#E5E7EB', true: '#22C55E' }}
        thumbColor="#FFFFFF"
        value={value}
        onValueChange={onValueChange}
      />
    </View>
  );
}

export function MorePill({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={active ? undefined : soft}
      className={`mr-2 h-9 items-center justify-center rounded-full px-4 ${
        active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
      }`}
    >
      <Text numberOfLines={1} className={`text-[13px] font-bold ${active ? 'text-white' : ink}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export const formatLakhs = (amount: number) => {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)} L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return rupees(amount);
};
