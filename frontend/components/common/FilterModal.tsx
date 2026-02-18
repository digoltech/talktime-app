import { FontAwesome } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { Modal, View, Text, ScrollView, Pressable } from 'react-native';

import { Button } from '@/components/ui/Button';

import { InputField } from '../ui/InputField';
import { StoreSelector } from './StoreSelector';
import { BrandSelector } from './BrandSelector';

interface FilterConfig {
  key: string;
  label: string;
  options?: { label: string; value: string }[];
  type: 'text' | 'select' | 'store' | 'brand' | 'availability' | 'role';
}

interface FilterModalProps {
  isDark: boolean;
  visible: boolean;
  clearFilters: () => void;
  filterConfig: FilterConfig[];
  filters: Record<string, string>;
  setFilterModalVisible: (visible: boolean) => void;
  handleFilterChange: (key: string, value: string) => void;
}

export function FilterModal({
  clearFilters,
  filterConfig,
  filters,
  handleFilterChange,
  isDark,
  setFilterModalVisible,
  visible,
}: FilterModalProps) {
  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={() => setFilterModalVisible(false)}
    >
      <View className="flex-1 justify-end bg-black/50">
        <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 max-h-[70%]">
          <View className="flex-row justify-between items-center mb-6">
            <Text className="text-xl font-bold text-gray-900 dark:text-white">Filter Options</Text>
            <Pressable onPress={() => setFilterModalVisible(false)}>
              <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
          </View>
          <ScrollView>
            {filterConfig.map(({ key, label, options, type }) => (
              <View key={key} className="mb-5">
                <Text className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3">{label}</Text>
                {type === 'select' && options && (
                  <View className="border border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
                    <Picker
                      selectedValue={filters[key] || ''}
                      onValueChange={itemValue => handleFilterChange(key, itemValue)}
                      style={{
                        color: isDark ? '#FFFFFF' : '#000000',
                        height: 50,
                        marginLeft: '2.5%',
                        width: '95%',
                      }}
                    >
                      <Picker.Item label={`All ${label}`} value="" />
                      {options.map(option => (
                        <Picker.Item key={option.value} label={option.label} value={option.value} />
                      ))}
                    </Picker>
                  </View>
                )}
                {type === 'text' && (
                  <InputField
                    className="border border-gray-300 dark:border-gray-700 rounded-xl p-3 text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800"
                    placeholder={`Enter ${label.toLowerCase()}`}
                    placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
                    value={filters[key] || ''}
                    onChangeText={text => handleFilterChange(key, text)}
                  />
                )}
                {type === 'store' && (
                  <StoreSelector
                    selectedStoreId={filters[key] || undefined}
                    onSelectStore={storeId => handleFilterChange(key, storeId)}
                  />
                )}
                {type === 'brand' && (
                  <BrandSelector
                    selectedBrand={filters[key] || ''}
                    onSelectBrand={brand => handleFilterChange(key, brand)}
                  />
                )}
                {type === 'availability' && (
                  <View className="flex-row space-x-3">
                    <View className="flex-1 mr-2">
                      <Button
                        title="In Stock"
                        variant={filters[key] === 'true' ? 'primary' : 'disabled'}
                        size="small"
                        onPress={() => handleFilterChange(key, 'true')}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        title="Out of Stock"
                        variant={filters[key] === 'false' ? 'primary' : 'disabled'}
                        size="small"
                        onPress={() => handleFilterChange(key, 'false')}
                      />
                    </View>
                  </View>
                )}
                {type === 'role' && (
                  <View className="border border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
                    <Picker
                      selectedValue={filters[key] || ''}
                      onValueChange={itemValue => handleFilterChange(key, itemValue)}
                      style={{
                        color: isDark ? '#FFFFFF' : '#000000',
                        height: 50,
                        marginLeft: '2.5%',
                        width: '95%',
                      }}
                    >
                      <Picker.Item label="All Roles" value="" />
                      {options?.map(option => (
                        <Picker.Item key={option.value} label={option.label} value={option.value} />
                      ))}
                    </Picker>
                  </View>
                )}
              </View>
            ))}
            <View className="flex-row space-x-4 justify-between mt-3">
              <View className="flex-1">
                <Button
                  title="Cancel Filters"
                  icon="times"
                  iconSize={16}
                  variant="secondary"
                  size="small"
                  onPress={clearFilters}
                  accessibilityLabel="Clear all filters"
                  style={{ marginBottom: 14, marginHorizontal: 8 }}
                />
              </View>
              <View className="flex-1">
                <Button
                  title="Apply Filters"
                  icon="check"
                  iconSize={16}
                  variant="primary"
                  size="small"
                  onPress={() => setFilterModalVisible(false)}
                  accessibilityLabel="Apply filters"
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
