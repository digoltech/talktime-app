import { View, Text } from 'react-native';

import type { DiscountSectionProps } from '@/types/newPhone.types';

import { Dropdown } from '@/components/ui/Dropdown';
import { InputField } from '@/components/ui/InputField';

const discountTypeOptions = ['FLAT', 'PERCENTAGE'];
const discountCardTypeOptions = ['VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER'];

export function DiscountSection({ discount, handleDiscountChange }: DiscountSectionProps) {
  return (
    <View className="mx-6 mb-8">
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
        Discount (Optional)
      </Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6">
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Discount Type</Text>
        <Dropdown
          options={discountTypeOptions}
          selectedValue={discount.discountType || undefined}
          onSelect={value => handleDiscountChange('discountType', String(value))}
          placeholder="Select Discount Type"
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Discount Card Type</Text>
        <Dropdown
          options={discountCardTypeOptions}
          selectedValue={discount.discountCardType || undefined}
          onSelect={value => handleDiscountChange('discountCardType', String(value))}
          placeholder="Select Discount Card Type"
        />
        <InputField
          placeholder="Discount Duration (months)"
          value={discount.discountDuration}
          onChangeText={text => handleDiscountChange('discountDuration', text)}
          keyboardType="numeric"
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
