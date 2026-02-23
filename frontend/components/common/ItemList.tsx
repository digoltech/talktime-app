import type { JSX } from 'react';

import { FontAwesome } from '@expo/vector-icons';
import { FlatList, View, Text, Pressable } from 'react-native';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

interface ItemListProps<T> {
  data: T[];
  isDark: boolean;
  emptyMessage: string;
  header?: JSX.Element;
  footer?: JSX.Element;
  refreshing?: boolean;
  onRefresh?: () => void;
  scrollEnabled?: boolean;
  onItemPress: (item: T) => void;
  keyExtractor: (item: T) => string;
  renderItemContent: (item: T) => JSX.Element;
}

export function ItemList<T>({
  data,
  emptyMessage,
  footer,
  header,
  isDark,
  keyExtractor,
  onItemPress,
  onRefresh,
  refreshing,
  renderItemContent,
  scrollEnabled = true,
}: ItemListProps<T>) {
  const renderItem = ({ item }: { item: T }) => (
    <Pressable
      onPress={() => onItemPress(item)}
      className="mx-2 mb-5 bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6"
    >
      {renderItemContent(item)}
    </Pressable>
  );

  return (
    <>
      {refreshing && data.length === 0 ? (
        <ListSkeleton rows={6} />
      ) : (
        <FlatList
          data={data}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 20 }}
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          ListEmptyComponent={
            <View className="p-8 items-center">
              <FontAwesome name="exclamation-circle" size={48} color="#9CA3AF" />
              <Text className="text-gray-500 dark:text-gray-400 mt-3 text-center font-medium">{emptyMessage}</Text>
            </View>
          }
          scrollEnabled={scrollEnabled}
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
      )}
    </>
  );
}
