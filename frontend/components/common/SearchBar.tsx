import { FontAwesome } from '@expo/vector-icons';
import { View, TextInput, Pressable } from 'react-native';

interface SearchBarProps {
  search: string;
  isDark: boolean;
  placeholder: string;
  onSearchChange: (text: string) => void;
}

export function SearchBar({ isDark, onSearchChange, placeholder, search }: SearchBarProps) {
  return (
    <View className="mx-4 mb-4">
      <View className="relative">
        <TextInput
          className="border border-gray-300 dark:border-gray-700 rounded-xl px-3 py-4 pl-10 text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800"
          placeholder={placeholder}
          placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
          value={search}
          onChangeText={onSearchChange}
        />
        <FontAwesome
          name="search"
          size={18}
          color={isDark ? '#9CA3AF' : '#6B7280'}
          style={{ left: 12, position: 'absolute', top: 14 }}
        />
        {search && (
          <Pressable onPress={() => onSearchChange('')} className="absolute right-3 top-3">
            <FontAwesome name="times" size={18} color="#6B7280" />
          </Pressable>
        )}
      </View>
    </View>
  );
}
