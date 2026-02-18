import { forwardRef } from 'react';
import { View, Text, TextInput, TextInputProps } from 'react-native';

interface InputFieldProps extends TextInputProps {
  required?: boolean;
  editable?: boolean;
  error?: string;
  placeholder: string;
  value: string | undefined;
  onSubmitEditing?: () => void;
  onChangeText: (text: string) => void;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
}

const InputField = forwardRef<TextInput, InputFieldProps>(
  (
    {
      editable = true,
      error,
      keyboardType,
      onChangeText,
      onSubmitEditing,
      placeholder,
      required = false,
      value,
      ...rest
    },
    ref,
  ) => (
    <View className="mb-5">
      <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        {placeholder} {required && <Text className="text-red-500">*</Text>}
      </Text>
      <TextInput
        ref={ref}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        returnKeyType="next"
        onSubmitEditing={onSubmitEditing}
        editable={editable}
        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:border-primary focus:bg-gray-50 dark:focus:bg-gray-800"
        placeholderTextColor="#9CA3CF"
        {...rest}
      />
      {error && <Text className="text-red-500 text-xs mt-1">{error}</Text>}
    </View>
  ),
);

InputField.displayName = 'InputField';

export { InputField };
