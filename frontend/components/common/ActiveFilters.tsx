import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Pressable } from 'react-native';

import { Button } from '@/components/ui/Button';

interface ActiveFiltersProps {
  isDark: boolean;
  clearFilters: () => void;
  filters: Record<string, string | null>;
  onFilterRemove?: (key: string) => void;
  filterDisplay?: Record<string, (value: string) => string>;
}

export function ActiveFilters({
  clearFilters,
  filterDisplay = {},
  filters,
  isDark,
  onFilterRemove,
}: ActiveFiltersProps) {
  const activeFilters = Object.entries(filters).filter(([_, value]) => value);

  if (!activeFilters.length) return null;

  return (
    <View className="mx-6 mb-6">
      <Text className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3">Active Filters:</Text>
      <View className="flex-row flex-wrap items-center">
        {activeFilters.map(([key, value]) => (
          <View key={key} className="flex-row items-center px-3 py-3 bg-blue-100 dark:bg-blue-900 rounded-xl mr-2 mb-2">
            <Text className="text-base text-blue-900 dark:text-blue-200">
              {key.charAt(0).toUpperCase() + key.slice(1)}: {filterDisplay[key]?.(value!) || value}
            </Text>
            <Pressable onPress={() => onFilterRemove && onFilterRemove(key)}>
              <FontAwesome name="times" size={18} color="#2563EB" className="ml-2" />
            </Pressable>
          </View>
        ))}
        <Button
          title="Clear All Filters"
          icon="times"
          variant="danger"
          size="extra-small"
          iconSize={16}
          onPress={clearFilters}
          accessibilityLabel="Clear all filters"
          style={{ marginLeft: 0, paddingHorizontal: 6, paddingVertical: 2 }}
        />
      </View>
    </View>
  );
}
