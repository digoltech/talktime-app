import { View, type DimensionValue } from 'react-native';
import { useColorScheme } from 'nativewind';

type SkeletonBlockProps = {
  width?: DimensionValue;
  height?: number;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
  className?: string;
};

const roundMap = {
  sm: 'rounded',
  md: 'rounded-md',
  lg: 'rounded-xl',
  full: 'rounded-full',
} as const;

export function SkeletonBlock({ width = '100%', height = 16, rounded = 'md', className = '' }: SkeletonBlockProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <View
      className={`${roundMap[rounded]} ${className}`}
      style={{
        width,
        height,
        backgroundColor: isDark ? '#374151' : '#E5E7EB',
      }}
    />
  );
}
