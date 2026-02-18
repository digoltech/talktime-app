import { View, Text } from 'react-native';

import { Button } from '@/components/ui/Button';

interface PaginationControlsProps {
  page: number;
  isDark: boolean;
  totalPages: number;
  setPage: (page: number) => void;
}

export function PaginationControls({ page, setPage, totalPages }: PaginationControlsProps) {
  return (
    <View className="flex-row justify-between items-center mx-6 mb-8">
      <Button
        title="Previous"
        icon="chevron-left"
        variant="secondary"
        size="small"
        onPress={() => page > 1 && setPage(page - 1)}
        disabled={page === 1}
        accessibilityLabel="Previous page"
      />
      <Text className="text-base font-medium text-gray-900 dark:text-white">
        Page {page} of {totalPages}
      </Text>
      <Button
        title="Next"
        icon="chevron-right"
        variant="secondary"
        size="small"
        onPress={() => page < totalPages && setPage(page + 1)}
        disabled={page === totalPages}
        accessibilityLabel="Next page"
      />
    </View>
  );
}
