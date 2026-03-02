import { useState } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Pressable, Modal, FlatList } from 'react-native';

interface DropdownProps {
  options: string[];
  placeholder: string;
  selectedValue: string | number | undefined;
  onSelect: (value: string | number) => void;
}

export function Dropdown({ onSelect, options, placeholder, selectedValue }: DropdownProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [modalVisible, setModalVisible] = useState(false);
  const hasSelectedValue = selectedValue !== undefined && selectedValue !== null && `${selectedValue}` !== '';

  const renderItem = ({ item }: { item: string }) => (
    <Pressable
      onPress={() => {
        const parsedValue = item.match(/^\d+/) ? parseInt(item) : item;
        onSelect(parsedValue);
        setModalVisible(false);
      }}
      className={`px-5 py-4 border-b border-gray-100 dark:border-gray-800 ${isDark ? 'bg-gray-900' : 'bg-white'} ${
        hasSelectedValue && String(selectedValue).toLowerCase() === String(item).toLowerCase()
          ? 'bg-blue-50 dark:bg-blue-900'
          : ''
      }`}
      accessibilityRole="menuitem"
      accessibilityLabel={`Select ${item}`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-gray-900 dark:text-white">{item}</Text>
        {hasSelectedValue && String(selectedValue).toLowerCase() === String(item).toLowerCase() && (
          <FontAwesome name="check" size={16} color="#10B981" />
        )}
      </View>
    </Pressable>
  );

  return (
    <View className="mb-4">
      <Pressable
        onPress={() => setModalVisible(true)}
        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel={placeholder}
      >
        <Text className="text-gray-900 dark:text-white">
          {hasSelectedValue ? `${selectedValue}` : placeholder}
        </Text>
      </Pressable>
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">{placeholder}</Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close dropdown"
              >
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>
            <FlatList
              data={options}
              keyExtractor={item => item}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 20 }}
              ListEmptyComponent={
                <View className="p-4">
                  <Text className="text-gray-500 dark:text-gray-400 text-center">No options available</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
