import { View } from 'react-native';

import { SkeletonBlock } from './SkeletonBlock';

type ListSkeletonProps = {
  rows?: number;
};

export function ListSkeleton({ rows = 6 }: ListSkeletonProps) {
  return (
    <View className="px-4 py-4">
      <SkeletonBlock height={40} rounded="lg" />
      <View className="h-4" />
      {Array.from({ length: rows }).map((_, index) => (
        <View key={`list-skeleton-${index}`} className="mb-4 rounded-2xl border border-gray-200 dark:border-gray-800 p-4">
          <SkeletonBlock width="45%" height={16} className="mb-2" />
          <SkeletonBlock width="70%" height={14} className="mb-2" />
          <SkeletonBlock width="55%" height={14} />
        </View>
      ))}
    </View>
  );
}
