import { View } from 'react-native';

import { SkeletonBlock } from './SkeletonBlock';

type ListSkeletonProps = {
  rows?: number;
  showSearch?: boolean;
};

export function ListSkeleton({ rows = 6, showSearch = true }: ListSkeletonProps) {
  return (
    <View className={showSearch ? 'px-4 py-4' : 'py-2'}>
      {showSearch && (
        <>
          <SkeletonBlock height={40} rounded="lg" />
          <View className="h-4" />
        </>
      )}
      {Array.from({ length: rows }).map((_, index) => (
        <View
          key={`list-skeleton-${index}`}
          className="mb-3 rounded-[22px] border border-gray-200/80 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
        >
          <SkeletonBlock width="45%" height={16} className="mb-2" />
          <SkeletonBlock width="70%" height={14} className="mb-2" />
          <SkeletonBlock width="55%" height={14} />
        </View>
      ))}
    </View>
  );
}
