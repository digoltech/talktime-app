import { useColorScheme } from 'nativewind';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text, Modal, ScrollView, Pressable } from 'react-native';

import type { VariantModalProps } from '@/types/newPhone.types';

import { Button } from '@/components/ui/Button';
import { Dropdown } from '@/components/ui/Dropdown';
import { InputField } from '@/components/ui/InputField';

const colorOptions = [
  'Black',
  'White',
  'Blue',
  'Red',
  'Green',
  'Silver',
  'Gold',
  'Purple',
  'Grey',
  'Midnight',
  'Starlight',
  'Space Grey',
];

export function VariantModal({
  addOrUpdateVariant,
  currentVariant,
  editingVariantIndex,
  handleVariantChange,
  inputRefs = {},
  isEditMode = false,
  setVariantModalVisible,
  visible,
}: VariantModalProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={() => setVariantModalVisible(false)}
    >
      <View className="flex-1 justify-end bg-black/50">
        <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 max-h-[70%]">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-gray-900 dark:text-white">
              {editingVariantIndex !== null ? 'Edit Variant' : 'Add Variant'}
            </Text>
            <Pressable onPress={() => setVariantModalVisible(false)}>
              <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
          </View>
          <ScrollView>
            <InputField
              placeholder="RAM (e.g., 8)"
              value={currentVariant.ram.replace('GB', '')}
              onChangeText={text => handleVariantChange('ram', text ? `${text}GB` : '')}
              required
              ref={inputRefs.ram}
              onSubmitEditing={() => inputRefs.storage?.current?.focus()}
              keyboardType="numeric"
            />
            <InputField
              placeholder="Storage (e.g., 128)"
              value={currentVariant.storage.replace('GB', '')}
              onChangeText={text => handleVariantChange('storage', text ? `${text}GB` : '')}
              required
              ref={inputRefs.storage}
              onSubmitEditing={() => inputRefs.color?.current?.focus()}
              keyboardType="numeric"
            />
            <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Color</Text>
            <Dropdown
              options={colorOptions}
              selectedValue={currentVariant.color}
              onSelect={value => handleVariantChange('color', value.toString())}
              placeholder="Select Color"
            />
            <InputField
              placeholder="Price (e.g., 15999)"
              value={currentVariant.price ? currentVariant.price.toString() : ''}
              onChangeText={text => handleVariantChange('price', text)}
              keyboardType="numeric"
              required
              ref={inputRefs.price}
              onSubmitEditing={() => inputRefs.stock?.current?.focus()}
            />
            <InputField
              placeholder="Stock (e.g., 10)"
              value={currentVariant.stock ? currentVariant.stock.toString() : ''}
              onChangeText={text => handleVariantChange('stock', text)}
              keyboardType="numeric"
              required
              ref={inputRefs.stock}
              onSubmitEditing={() => inputRefs.stockThreshold?.current?.focus()}
            />
            <InputField
              placeholder="Stock Threshold (e.g., 0)"
              value={currentVariant.stockThreshold ? currentVariant.stockThreshold.toString() : ''}
              onChangeText={text => handleVariantChange('stockThreshold', text)}
              keyboardType="numeric"
              ref={inputRefs.stockThreshold}
              onSubmitEditing={() => (isEditMode ? inputRefs.discountId?.current?.focus() : undefined)}
            />
            {isEditMode && (
              <>
                <InputField
                  placeholder="Discount ID (optional)"
                  value={currentVariant.discountId ? currentVariant.discountId.toString() : ''}
                  onChangeText={text => handleVariantChange('discountId', text)}
                  keyboardType="numeric"
                  ref={inputRefs.discountId}
                />
                <View className="mb-4">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Active Status</Text>
                  <View className="flex-row">
                    <Button
                      title="Active"
                      variant={currentVariant.isActive ? 'primary' : 'disabled'}
                      size="small"
                      onPress={() => handleVariantChange('isActive', true)}
                      style={{ marginRight: 4 }}
                    />
                    <Button
                      title="Inactive"
                      variant={!currentVariant.isActive ? 'primary' : 'disabled'}
                      size="small"
                      onPress={() => handleVariantChange('isActive', false)}
                    />
                  </View>
                </View>
              </>
            )}
            <View className="mb-4">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Is Base Variant</Text>
              <View className="flex-row">
                <Button
                  title="Yes"
                  variant={currentVariant.isBase ? 'primary' : 'disabled'}
                  size="small"
                  onPress={() => handleVariantChange('isBase', true)}
                  style={{ marginRight: 4 }}
                />
                <Button
                  title="No"
                  variant={!currentVariant.isBase ? 'primary' : 'disabled'}
                  size="small"
                  onPress={() => handleVariantChange('isBase', false)}
                />
              </View>
            </View>
            <Button
              title={editingVariantIndex !== null ? 'Update Variant' : 'Add Variant'}
              icon="plus"
              variant="success"
              size="medium"
              onPress={addOrUpdateVariant}
              accessibilityLabel={editingVariantIndex !== null ? 'Update variant' : 'Add variant'}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
