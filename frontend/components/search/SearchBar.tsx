import { Feather } from '@expo/vector-icons';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { notifyInfo } from '@/lib/toast';

export const softShadow = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };

/* With onPress it is a button that opens Search; without it, a real input */
export function SearchBar({ onPress, ...input }: TextInputProps & { onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={softShadow}
      className="h-[50px] flex-row items-center pl-4 pr-2 mb-4 rounded-full bg-white dark:bg-gray-900"
    >
      <Feather name="search" size={19} color="#6B6780" />
      <View className="flex-1 ml-3" pointerEvents={onPress ? 'none' : 'auto'}>
        <TextInput
          placeholder="Search phone, IMEI or customer"
          placeholderTextColor="#8A869E"
          editable={!onPress}
          {...input}
          className="text-[15px] text-[#15121F] dark:text-white"
        />
      </View>
      <Pressable
        accessibilityLabel="Voice search"
        hitSlop={8}
        onPress={() => notifyInfo('Coming soon', 'Voice search is not available yet')}
        className="mx-2"
      >
        <Feather name="mic" size={19} color="#5B4BFF" />
      </Pressable>
      <Pressable
        accessibilityLabel="Scan code"
        onPress={() => notifyInfo('Coming soon', 'IMEI scan is not available yet')}
        className="w-9 h-9 rounded-full items-center justify-center bg-[#5B4BFF]"
      >
        <Feather name="maximize" size={17} color="#FFFFFF" />
      </Pressable>
    </Pressable>
  );
}
