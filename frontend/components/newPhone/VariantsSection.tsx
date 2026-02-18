import { View, Text } from 'react-native';

import type { VariantsSectionProps } from '@/types/newPhone.types';

import { Button } from '@/components/ui/Button';

export function VariantsSection({
  editVariant,
  isEditMode = false,
  removeVariant,
  setVariantModalVisible,
  variants,
}: VariantsSectionProps) {
  return (
    <View className="mx-6 mb-8">
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
        Variants ({variants.length})
      </Text>
      <View className="mb-4">
        <Button
          title="Add Variant"
          icon="plus"
          variant="primary"
          size="small"
          onPress={() => setVariantModalVisible(true)}
          accessibilityLabel="Add new variant"
        />
      </View>
      {variants.map((variant, index) => (
        <View
          key={index}
          className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6 mb-4"
        >
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white">
              {variant.ram} RAM • {variant.storage} Storage • {variant.color}
            </Text>
            {variant.isBase && (
              <View className="bg-blue-100 dark:bg-blue-900 px-3 py-1 rounded-full">
                <Text className="text-xs font-medium text-blue-800 dark:text-blue-200">Base</Text>
              </View>
            )}
          </View>
          <Text className="text-base text-gray-600 dark:text-gray-300 mt-2">
            Price: ₹{variant.price}, Stock: {variant.stock}, Threshold: {variant.stockThreshold}
            {isEditMode && variant.isActive !== undefined && `, Active: ${variant.isActive ? 'Yes' : 'No'}`}
          </Text>
          <View className="flex-row mt-4 space-x-2">
            {isEditMode && editVariant && (
              <Button
                title="Edit Variant"
                icon="edit"
                variant="secondary"
                size="extra-small"
                onPress={() => editVariant(index)}
                accessibilityLabel={`Edit variant ${variant.ram} ${variant.storage} ${variant.color}`}
                style={{ marginRight: 6 }}
              />
            )}
            <Button
              title="Remove Variant"
              icon="trash"
              variant="danger"
              size="extra-small"
              onPress={() => removeVariant(index)}
              accessibilityLabel={`Remove variant ${variant.ram} ${variant.storage} ${variant.color}`}
              style={{ marginRight: 4 }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
