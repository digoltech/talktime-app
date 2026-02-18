import { View, Text } from 'react-native';

import type { DiscountSectionProps } from '@/types/newPhone.types';

import { InputField } from '@/components/ui/InputField';

export function DiscountSection({ discount, handleDiscountChange }: DiscountSectionProps) {
  return (
    <View className="mx-6 mb-8">
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
        Discount (Optional)
      </Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6">
        <InputField
          placeholder="Discount Type (e.g., Percentage)"
          value={discount.discountType}
          onChangeText={text => handleDiscountChange('discountType', text)}
        />
        <InputField
          placeholder="Discount Card Type (e.g., Credit Card)"
          value={discount.discountCardType}
          onChangeText={text => handleDiscountChange('discountCardType', text)}
        />
        <InputField
          placeholder="Discount Duration (e.g., 6 months)"
          value={discount.discountDuration}
          onChangeText={text => handleDiscountChange('discountDuration', text)}
        />
        <InputField
          placeholder="Company Discount (%)"
          value={discount.companyDiscount}
          onChangeText={text => handleDiscountChange('companyDiscount', text)}
          keyboardType="numeric"
        />
        <InputField
          placeholder="Shop Discount (%)"
          value={discount.shopDiscount}
          onChangeText={text => handleDiscountChange('shopDiscount', text)}
          keyboardType="numeric"
        />
      </View>
    </View>
  );
}
