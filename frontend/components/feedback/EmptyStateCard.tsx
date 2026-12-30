import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type EmptyStateCardProps = {
  actionLabel?: string;
  description: string;
  icon?: keyof typeof Feather.glyphMap;
  iconBgClassName?: string;
  iconColor?: string;
  onAction?: () => void;
  title: string;
};

const cardShadow = {
  elevation: 2,
  shadowColor: '#15121F',
  shadowOffset: { height: 2, width: 0 },
  shadowOpacity: 0.05,
  shadowRadius: 8,
};

export function EmptyStateCard({
  actionLabel,
  description,
  icon = 'inbox',
  iconBgClassName = 'bg-[#ECE9FF] dark:bg-violet-950/60',
  iconColor = '#5B4BFF',
  onAction,
  title,
}: EmptyStateCardProps) {
  return (
    <View style={cardShadow} className="items-center rounded-[24px] bg-white px-6 py-10 dark:bg-gray-900">
      <View className={`mb-3 h-12 w-12 items-center justify-center rounded-full ${iconBgClassName}`}>
        <Feather name={icon} size={22} color={iconColor} />
      </View>
      <Text className="text-center text-[15px] font-bold text-[#15121F] dark:text-white">{title}</Text>
      <Text className="mt-1 text-center text-[13px] text-[#6B6780] dark:text-gray-400">{description}</Text>
      {!!actionLabel && !!onAction && (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          className="mt-4 h-10 items-center justify-center rounded-full bg-[#5B4BFF] px-5"
        >
          <Text className="text-[13px] font-bold text-white">{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}
