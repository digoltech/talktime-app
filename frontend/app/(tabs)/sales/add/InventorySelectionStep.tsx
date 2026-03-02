import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { ScrollView, Pressable, View, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { InventoryType } from '@/types/sale.types';
import { useSaleForm } from '@/context/SaleFormContext';
import { InventorySelector } from '@/components/sale/InventorySelector';

export default function InventorySelectionStep() {
  const { formData, lineItems, addOrToggleItems, clearItems, updateItemQty, purchaseSubtotal } = useSaleForm();
  const [errors, setErrors] = useState<{ inventory?: string; customerId?: string }>({});
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const [selectedType, setSelectedType] = useState<InventoryType | ''>(lineItems[0]?.type || '');

  const validateStep = () => {
    const errs: typeof errors = {};
    if (!lineItems.length) errs.inventory = 'Select at least one inventory item';
    if (!formData.customerId) errs.customerId = 'Customer is required';
    setErrors(errs);
    if (Object.keys(errs).length) {
      notifyError('Please complete required fields' , { title: 'Validation Error' });
      return false;
    }
    return true;
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <View className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 py-4">
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center"
          >
            <FontAwesome name="arrow-left" size={16} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>

          <View className="flex-1 items-center mx-4">
            <Text className="text-lg font-bold text-gray-900 dark:text-white">Select Inventory</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Step 2 of 3</Text>
          </View>

          <View className="w-10" />
        </View>

        {/* Progress Bar */}
        <View className="flex-row mt-4 space-x-2">
          <View className="flex-1 h-1 bg-green-500 rounded-full" />
          <View className="flex-1 h-1 bg-blue-500 rounded-full" />
          <View className="flex-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Inventory Selection Card */}
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 mb-4">
          <Text className="text-base font-semibold text-gray-900 dark:text-white mb-1">Add Items</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mb-4">Select items from inventory</Text>

          <InventorySelector
            isDark={isDark}
            selectedType={selectedType}
            setSelectedType={type => {
              if (lineItems.length && selectedType && selectedType !== type) {
                clearItems();
              }
              setSelectedType(type);
            }}
            onAddItems={addOrToggleItems}
          />

          {errors.inventory && (
            <View className="flex-row items-center mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
              <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.inventory}</Text>
            </View>
          )}

          {errors.customerId && (
            <View className="flex-row items-center mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
              <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.customerId}</Text>
            </View>
          )}
        </View>

        {/* Selected Items */}
        {lineItems.length > 0 && (
          <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-semibold text-gray-900 dark:text-white">Selected Items</Text>
              <View className="px-2 py-1 bg-blue-100 dark:bg-blue-900 rounded-md">
                <Text className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  {lineItems.length} {lineItems.length === 1 ? 'item' : 'items'}
                </Text>
              </View>
            </View>

            {lineItems.map(li => (
              <View
                key={li.id}
                className="p-4 mb-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
              >
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-medium text-gray-900 dark:text-white" numberOfLines={2}>
                      {li.name}
                    </Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      ₹{li.unitFinalPurchasePrice.toLocaleString()} per unit
                    </Text>
                    {!!li.stock && (
                      <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">Stock: {li.stock}</Text>
                    )}
                  </View>
                  <Pressable
                    onPress={() =>
                      addOrToggleItems([
                        {
                          id: li.id,
                          name: li.name,
                          type: li.type,
                          unitFinalPurchasePrice: li.unitFinalPurchasePrice,
                          quantity: li.quantity,
                          stock: li.stock,
                        },
                      ])
                    }
                    className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 items-center justify-center"
                  >
                    <FontAwesome name="trash-o" size={14} color={isDark ? '#F87171' : '#EF4444'} />
                  </Pressable>
                </View>

                {/* Quantity Controls */}
                <View className="flex-row items-center mt-3">
                  <Text className="text-sm text-gray-700 dark:text-gray-300 mr-3">Quantity</Text>
                  <View className="flex-1 flex-row items-center">
                    <Pressable
                      onPress={() => updateItemQty(li.id, Math.max(1, li.quantity - 1))}
                      className="w-9 h-9 rounded-l-lg bg-gray-200 dark:bg-gray-700 items-center justify-center border border-gray-300 dark:border-gray-600"
                    >
                      <FontAwesome name="minus" size={12} color={isDark ? '#D1D5DB' : '#4B5563'} />
                    </Pressable>
                    <TextInput
                      className="flex-1 h-9 text-center text-base font-medium text-gray-900 dark:text-white bg-white dark:bg-gray-900 border-t border-b border-gray-300 dark:border-gray-600"
                      keyboardType="numeric"
                      value={String(li.quantity)}
                      onChangeText={v => updateItemQty(li.id, Number(v.replace(/[^0-9]/g, '')) || 1)}
                    />
                    <Pressable
                      onPress={() => updateItemQty(li.id, li.quantity + 1)}
                      className="w-9 h-9 rounded-r-lg bg-gray-200 dark:bg-gray-700 items-center justify-center border border-gray-300 dark:border-gray-600"
                    >
                      <FontAwesome name="plus" size={12} color={isDark ? '#D1D5DB' : '#4B5563'} />
                    </Pressable>
                  </View>
                </View>

                {/* Line Total */}
                <View className="flex-row justify-between items-center mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                  <Text className="text-sm text-gray-600 dark:text-gray-400">Line Total</Text>
                  <Text className="text-base font-semibold text-gray-900 dark:text-white">
                    ₹{(li.quantity * li.unitFinalPurchasePrice).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}

            {/* Subtotal */}
            <View className="flex-row justify-between items-center mt-2 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Text className="text-base font-semibold text-gray-900 dark:text-white">Purchase Subtotal</Text>
              <Text className="text-lg font-bold text-blue-600 dark:text-blue-400">
                ₹{purchaseSubtotal.toLocaleString()}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Button */}
      {lineItems.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-4 py-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-sm text-gray-600 dark:text-gray-400">Total Amount</Text>
            <Text className="text-lg font-bold text-blue-600 dark:text-blue-400">
              ₹{purchaseSubtotal.toLocaleString()}
            </Text>
          </View>
          <Button
            title="Continue to Payment"
            variant="primary"
            size="small"
            onPress={() => {
              if (validateStep()) router.push('/sales/add/PaymentSelectionStep');
            }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}
