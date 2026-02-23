import { View } from 'react-native';

import { SkeletonBlock } from './SkeletonBlock';

export function DetailSkeleton() {
  return (
    <View className="px-4 py-4">
      <SkeletonBlock width="40%" height={20} className="mb-4" />
      <SkeletonBlock width="100%" height={180} rounded="lg" className="mb-4" />
      {Array.from({ length: 6 }).map((_, index) => (
        <View key={`detail-row-${index}`} className="mb-3">
          <SkeletonBlock width="28%" height={12} className="mb-1" />
          <SkeletonBlock width="72%" height={16} />
        </View>
      ))}
    </View>
  );
}
