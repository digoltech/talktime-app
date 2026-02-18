import { View, Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { BrandSelector } from '@/components/common/BrandSelector';
import { StoreSelector } from '@/components/common/StoreSelector';
import { PhoneDetailsSectionProps } from '@/types/newPhone.types';

export function PhoneDetailsSection({
  errors,
  formData,
  handleInputChange,
  inputRefs = {},
  isEditMode = false,
}: PhoneDetailsSectionProps) {
  return (
    <View className="mx-6 mb-8">
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase mt-4">
        Phone Details
      </Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6">
        <View className="mb-4">
          <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Brand *</Text>
          <BrandSelector selectedBrand={formData.brand} onSelectBrand={brand => handleInputChange('brand', brand)} />
          {errors.brand && <Text className="text-red-500 text-xs mt-1">{errors.brand}</Text>}
        </View>
        <InputField
          placeholder="Model"
          value={formData.model}
          onChangeText={text => handleInputChange('model', text)}
          required
          ref={inputRefs.model}
          onSubmitEditing={() => inputRefs.baseRam?.current?.focus()}
        />
        {errors.model && <Text className="text-red-500 text-xs mt-1">{errors.model}</Text>}
        <InputField
          placeholder="Base RAM (e.g., 8)"
          value={formData.baseRam.replace('GB', '')}
          onChangeText={text => handleInputChange('baseRam', text ? `${text}GB` : '')}
          required
          ref={inputRefs.baseRam}
          onSubmitEditing={() => inputRefs.baseStorage?.current?.focus()}
          keyboardType="numeric"
        />
        {errors.baseRam && <Text className="text-red-500 text-xs mt-1">{errors.baseRam}</Text>}
        <InputField
          placeholder="Base Storage (e.g., 128)"
          value={formData.baseStorage.replace('GB', '')}
          onChangeText={text => handleInputChange('baseStorage', text ? `${text}GB` : '')}
          required
          ref={inputRefs.baseStorage}
          onSubmitEditing={() => inputRefs.baseColor?.current?.focus()}
          keyboardType="numeric"
        />
        {errors.baseStorage && <Text className="text-red-500 text-xs mt-1">{errors.baseStorage}</Text>}
        <InputField
          placeholder="Base Color (e.g., Black)"
          value={formData.baseColor}
          onChangeText={text => handleInputChange('baseColor', text)}
          required
          ref={inputRefs.baseColor}
          onSubmitEditing={() => inputRefs.basePrice?.current?.focus()}
        />
        {errors.baseColor && <Text className="text-red-500 text-xs mt-1">{errors.baseColor}</Text>}
        <InputField
          placeholder="Base Price (e.g., ₹10000)"
          value={formData.basePrice}
          onChangeText={text => handleInputChange('basePrice', text)}
          keyboardType="numeric"
          required
          ref={inputRefs.basePrice}
          onSubmitEditing={() => inputRefs.baseVariantStock?.current?.focus()}
        />
        {errors.basePrice && <Text className="text-red-500 text-xs mt-1">{errors.basePrice}</Text>}
        <InputField
          placeholder="Base Variant Stock (e.g., 10)"
          value={formData.baseVariantStock}
          onChangeText={text => handleInputChange('baseVariantStock', text)}
          keyboardType="numeric"
          required
          ref={inputRefs.baseVariantStock}
          onSubmitEditing={() => inputRefs.basePhoto?.current?.focus()}
        />
        {errors.baseVariantStock && <Text className="text-red-500 text-xs mt-1">{errors.baseVariantStock}</Text>}
        <InputField
          placeholder="Base Photo URL"
          value={formData.basePhoto}
          onChangeText={text => handleInputChange('basePhoto', text)}
          ref={inputRefs.basePhoto}
          onSubmitEditing={() => inputRefs.phoneLink?.current?.focus()}
        />
        <InputField
          placeholder="Phone Link"
          value={formData.phoneLink}
          onChangeText={text => handleInputChange('phoneLink', text)}
          ref={inputRefs.phoneLink}
          onSubmitEditing={() => (isEditMode ? inputRefs.discountId?.current?.focus() : undefined)}
        />
        <View className="mb-4">
          <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Store *</Text>
          <StoreSelector
            selectedStoreId={formData.storeId}
            onSelectStore={storeId => handleInputChange('storeId', storeId)}
          />
          {errors.storeId && <Text className="text-red-500 text-xs mt-1">{errors.storeId}</Text>}
        </View>
        {isEditMode && (
          <>
            <InputField
              placeholder="Discount ID (optional)"
              value={formData.discountId}
              onChangeText={text => handleInputChange('discountId', text)}
              keyboardType="numeric"
              ref={inputRefs.discountId}
              onSubmitEditing={() => inputRefs.baseVariantId?.current?.focus()}
            />
            <View className="mb-4">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Availability</Text>
              <View className="flex-row">
                <Button
                  title="Available"
                  variant={formData.availability ? 'primary' : 'disabled'}
                  size="small"
                  onPress={() => handleInputChange('availability', true)}
                  style={{ marginRight: 4 }}
                />
                <Button
                  title="Unavailable"
                  variant={!formData.availability ? 'primary' : 'disabled'}
                  size="small"
                  onPress={() => handleInputChange('availability', false)}
                />
              </View>
            </View>
            <InputField
              placeholder="Base Variant ID (optional)"
              value={formData.baseVariantId}
              onChangeText={text => handleInputChange('baseVariantId', text)}
              keyboardType="numeric"
              ref={inputRefs.baseVariantId}
            />
          </>
        )}
      </View>
    </View>
  );
}
