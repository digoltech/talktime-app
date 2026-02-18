import React, { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View, FlatList, TouchableOpacity } from 'react-native';

export type PickerItem = { label: string; value: string };

export function PickerField({
  label,
  value,
  onOpen,
  placeholder = 'Select…',
  disabled = false,
}: {
  label: string;
  value?: string;
  onOpen: () => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <View className="mb-5">
      <Text className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">{label}</Text>
      <Pressable
        disabled={disabled}
        onPress={onOpen}
        className={`h-12 rounded-xl px-4 flex-row items-center justify-between 
        ${disabled ? 'bg-gray-100 dark:bg-gray-700' : 'bg-gray-50 dark:bg-gray-800'}
        ${value ? 'border-2 border-blue-500' : 'border border-gray-300 dark:border-gray-600'}`}
      >
        <Text
          className={`text-base ${disabled ? 'text-gray-400 dark:text-gray-500' : 'text-gray-900 dark:text-gray-100'}`}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <Text className={`text-gray-400 dark:text-gray-500 ${disabled ? 'opacity-40' : ''}`}>▾</Text>
      </Pressable>
    </View>
  );
}

export function PickerModal({
  title,
  visible,
  items,
  onClose,
  onSelect,
}: {
  title: string;
  visible: boolean;
  items: PickerItem[];
  onClose: () => void;
  onSelect: (v: string) => void;
}) {
  const [q, setQ] = useState('');
  const filtered = items.filter(i => i.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-white dark:bg-gray-900">
        <View className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-gray-900 dark:text-gray-100">Select {title}</Text>
          <TouchableOpacity onPress={onClose} className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-gray-800">
            <Text className="text-gray-700 dark:text-gray-300">Close</Text>
          </TouchableOpacity>
        </View>
        <View className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <TextInput
            className="h-11 px-4 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 border border-gray-300 dark:border-gray-700"
            placeholder={`Search ${title.toLowerCase()}…`}
            placeholderTextColor="#9CA3AF"
            value={q}
            onChangeText={setQ}
          />
        </View>
        <FlatList
          data={filtered}
          keyExtractor={i => i.value}
          contentContainerStyle={{ padding: 20 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onSelect(item.value);
                onClose();
                setQ('');
              }}
              className="px-4 py-3 rounded-xl mb-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
            >
              <Text className="text-base text-gray-900 dark:text-gray-100">{item.label}</Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <View className="py-16 items-center">
              <Text className="text-gray-500 dark:text-gray-400">No results</Text>
            </View>
          }
        />
      </View>
    </Modal>
  );
}
