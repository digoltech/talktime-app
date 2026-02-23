import { View } from 'react-native';

import { SkeletonBlock } from './SkeletonBlock';

type CardSkeletonProps = {
  cards?: number;
};

export function CardSkeleton({ cards = 3 }: CardSkeletonProps) {
  return (
    <View className="px-4 py-4">
      {Array.from({ length: cards }).map((_, index) => (
        <View key={`card-skeleton-${index}`} className="mb-4 rounded-2xl border border-gray-200 dark:border-gray-800 p-4">
          <SkeletonBlock width="35%" height={16} className="mb-3" />
          <SkeletonBlock width="100%" height={90} rounded="lg" className="mb-3" />
          <SkeletonBlock width="65%" height={14} className="mb-2" />
          <SkeletonBlock width="50%" height={14} />
        </View>
      ))}
    </View>
  );
}
