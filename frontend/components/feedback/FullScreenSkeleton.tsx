import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SkeletonBlock } from './SkeletonBlock';

type FullScreenSkeletonProps = {
  showHeader?: boolean;
};

export function FullScreenSkeleton({ showHeader = true }: FullScreenSkeletonProps) {
  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <View className="flex-1 px-4 py-4">
        {showHeader ? (
          <>
            <SkeletonBlock width="52%" height={24} className="mb-4" />
            <SkeletonBlock width="100%" height={42} rounded="lg" className="mb-6" />
          </>
        ) : null}
        {Array.from({ length: 5 }).map((_, index) => (
          <View key={`fullscreen-skeleton-${index}`} className="mb-4 rounded-2xl border border-gray-200 dark:border-gray-800 p-4">
            <SkeletonBlock width="42%" height={16} className="mb-2" />
            <SkeletonBlock width="80%" height={14} className="mb-2" />
            <SkeletonBlock width="65%" height={14} />
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}
