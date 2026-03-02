import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { ScrollView, Pressable, View, Text, TextInput, Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import api from '@/services/sales.service';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { useAuth } from '@/context/AuthContext';
import { useSaleForm } from '@/context/SaleFormContext';
import { PaymentMethod, InventoryType } from '@/types/sale.types';
import { DiscountSelector } from '@/components/sale/DiscountSelector';

const cardTypes = ['VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER'];

export default function PaymentSelectionStep() {
  const {
    formData,
    setFormData,
    lineItems,
    updateItemSaleUnitPrice,
    updateItemDiscount,
    purchaseSubtotal,
    saleSubtotal,
  } = useSaleForm();
  const [errors, setErrors] = useState<{ paymentMethod?: string; upiId?: string; card?: string; salePrice?: string }>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken } = useAuth();
  const cartType = lineItems[0]?.type;

  const cardNumberRef = useRef<TextInput>(null);
  const cardHolderNameRef = useRef<TextInput>(null);
  const cardBankRef = useRef<TextInput>(null);
  const expiryDateRef = useRef<TextInput>(null);
  const cvvRef = useRef<TextInput>(null);
  const upiIdRef = useRef<TextInput>(null);

  const validate = () => {
    const newErr: typeof errors = {};
    if (!formData.paymentMethod) newErr.paymentMethod = 'Select a payment method';
    if (!cartType) newErr.salePrice = 'Add at least one inventory item';

    const mixedTypes = lineItems.some(li => li.type !== cartType);
    if (mixedTypes) {
      newErr.salePrice = 'Use a single inventory type per sale';
    }

    const badOldPhoneQty = lineItems.find(
      li => li.type === InventoryType.OLD_PHONE && Number(li.quantity) !== 1,
    );
    if (badOldPhoneQty) {
      newErr.salePrice = 'Each old phone must have quantity = 1';
    }

    const missingOldPhonePrice = lineItems.find(
      li => li.type === InventoryType.OLD_PHONE && (!li.unitSalePrice || li.unitSalePrice <= 0),
    );
    if (missingOldPhonePrice) {
      newErr.salePrice = (newErr.salePrice ? newErr.salePrice + ' & ' : '') + 'Enter sale price for all items';
    }

    if (formData.paymentMethod === PaymentMethod.UPI && !formData.upiId) newErr.upiId = 'UPI ID is required';

    if (formData.paymentMethod === PaymentMethod.CARD) {
      const c = formData.cardDetails;
      if (
        !c?.cardType ||
        !c.cardNumber ||
        !/^\d{12}$/.test(c.cardNumber) ||
        !c.cardHolderName ||
        !c.cardBank ||
        !c.expiryDate ||
        !/^(0[1-9]|1[0-2])\/\d{2}$/.test(c.expiryDate) ||
        !c.cvv ||
        !/^\d{3}$/.test(c.cvv)
      )
        newErr.card = 'Fill all card fields correctly';
    }

    setErrors(newErr);
    if (Object.keys(newErr).length) {
      notifyError('Please correct highlighted issues' , { title: 'Validation Error' });
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    try {
      setLoading(true);

      const basePayload = {
        customerId: Number(formData.customerId),
        paymentMethod: formData.paymentMethod,
        upiId: formData.paymentMethod === PaymentMethod.UPI ? formData.upiId : undefined,
        cardDetails: formData.paymentMethod === PaymentMethod.CARD ? formData.cardDetails : undefined,
      };

      if (cartType === InventoryType.OLD_PHONE) {
        const payload = {
          ...basePayload,
          items: lineItems.map(li => {
            let price = li.unitSalePrice || 0;
            if (li.discount && ['APPROVED', 'MODIFIED'].includes(li.discount.status || '')) {
              const discVal = li.discount.companyDiscount || li.discount.shopDiscount || 0;
              if (li.discount.discountType === 'PERCENTAGE') {
                price *= 1 - discVal / 100;
              } else {
                price -= discVal;
              }
              price = Math.max(0, price);
            }
            return {
              inventoryId: Number(li.id),
              quantity: 1,
              unitSalePrice: price,
            };
          }),
        };

        await api.post('/sales/old-phone/bulk', payload, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
      } else if (cartType === InventoryType.NEW_PHONE) {
        const payload = {
          ...basePayload,
          items: lineItems.map(li => ({
            discountId: li.discount?.linkedDiscountId
              ? Number(li.discount.linkedDiscountId)
              : li.discount?.id
              ? Number(li.discount.id)
              : undefined,
            inventoryId: Number(li.id),
            phoneVariantId: li.phoneVariantId ? Number(li.phoneVariantId) : undefined,
            quantity: Number(li.quantity),
          })),
        };

        await api.post('/sales/new-phone/bulk', payload, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
      } else {
        throw new Error('Unsupported inventory type');
      }

      notifySuccess('Success', 'Sale created successfully' );
      router.replace('/(tabs)/sales');
    } catch (error) {
      console.error('Error creating sale:', error);
      notifyError('Failed to create sale. Please try again.' , { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const net = useMemo(() => saleSubtotal - purchaseSubtotal, [saleSubtotal, purchaseSubtotal]);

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
            <Text className="text-lg font-bold text-gray-900 dark:text-white">Payment & Summary</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Step 3 of 3</Text>
          </View>
          <View className="w-10" />
        </View>
        {/* Progress Bar */}
        <View className="flex-row mt-4 space-x-2">
          <View className="flex-1 h-1 bg-green-500 rounded-full" />
          <View className="flex-1 h-1 bg-green-500 rounded-full" />
          <View className="flex-1 h-1 bg-blue-500 rounded-full" />
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          keyboardShouldPersistTaps="always"
          showsVerticalScrollIndicator={false}
        >
          {/* Items Review */}
          <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 mb-4">
            <Text className="text-base font-semibold text-gray-900 dark:text-white mb-4">Order Items</Text>

            {lineItems.map(li => {
              const price =
                li.type === InventoryType.NEW_PHONE
                  ? li.unitSalePrice ?? li.unitFinalPurchasePrice
                  : li.unitSalePrice || 0;
              const oldPhonePricePending =
                li.type === InventoryType.OLD_PHONE &&
                (li.purchaseStatus === 'PENDING' || !li.unitFinalPurchasePrice || li.unitFinalPurchasePrice <= 0);
              const discountBlockedReason =
                li.type === InventoryType.OLD_PHONE
                  ? oldPhonePricePending
                    ? 'Pricing is pending for this old phone. Add pricing first before creating a discount request.'
                    : !li.unitSalePrice || li.unitSalePrice <= 0
                    ? 'Enter the old phone sale price first, then create or apply a discount.'
                    : undefined
                  : !(li.unitSalePrice ?? li.unitFinalPurchasePrice) || (li.unitSalePrice ?? li.unitFinalPurchasePrice) <= 0
                  ? 'A valid selling price is required before creating a discount request.'
                  : undefined;
              let discountedPrice = price;
              if (li.discount && ['APPROVED', 'MODIFIED'].includes(li.discount.status || '')) {
                const discVal = li.discount.companyDiscount || li.discount.shopDiscount || 0;
                if (li.discount.discountType === 'PERCENTAGE') {
                  discountedPrice = price * (1 - discVal / 100);
                } else {
                  discountedPrice = price - discVal;
                }
                discountedPrice = Math.max(0, discountedPrice);
              }
              const lineSaleTotal = discountedPrice * li.quantity;

              return (
                <View
                  key={li.id}
                  className="p-4 mb-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
                >
                  <Text className="text-base font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                    {li.name}
                  </Text>
                  <Text className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                    Qty: {li.quantity} • {li.type === InventoryType.NEW_PHONE ? 'Base Price' : 'Purchase'}: ₹
                    {li.unitFinalPurchasePrice.toLocaleString()}
                  </Text>
                  {oldPhonePricePending ? (
                    <View className="mt-2 self-start rounded-full bg-yellow-100 px-3 py-1 dark:bg-yellow-900/30">
                      <Text className="text-xs font-semibold text-yellow-800 dark:text-yellow-300">
                        Price Pending
                      </Text>
                    </View>
                  ) : null}

                  {li.type === InventoryType.OLD_PHONE ? (
                    <View className="mt-3">
                      <Text className="text-sm text-gray-700 dark:text-gray-300 mb-2">Sale Price (per unit)</Text>
                      <TextInput
                        className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-base text-gray-900 dark:text-white bg-white dark:bg-gray-900"
                        keyboardType="numeric"
                        value={li.unitSalePrice ? String(li.unitSalePrice) : ''}
                        placeholder="Enter sale price"
                        placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                        onChangeText={v => updateItemSaleUnitPrice(li.id, v)}
                      />
                    </View>
                  ) : (
                    <View className="mt-3">
                      <Text className="text-sm text-gray-700 dark:text-gray-300 mb-2">Selling Price (per unit)</Text>
                      <View className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-3 bg-gray-100 dark:bg-gray-800">
                        <Text className="text-base text-gray-900 dark:text-white">
                          ₹{(li.unitSalePrice ?? li.unitFinalPurchasePrice).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  )}

                  <View className="mt-3">
                    <Text className="text-sm text-gray-700 dark:text-gray-300 mb-2">Discount</Text>
                    <DiscountSelector
                      inventoryType={li.type}
                      inventoryId={li.id}
                      storeId={li.storeId ? String(li.storeId) : undefined}
                      originalPrice={
                        li.type === InventoryType.OLD_PHONE
                          ? li.unitSalePrice
                          : li.unitSalePrice ?? li.unitFinalPurchasePrice
                      }
                      phoneVariantId={li.phoneVariantId}
                      isDark={isDark}
                      selectedDiscount={li.discount}
                      canCreateNew={!discountBlockedReason}
                      createDisabledReason={discountBlockedReason}
                      pricingRoute={
                        oldPhonePricePending ? `/(tabs)/oldPhone/OldPhoneProfile?id=${li.id}` : undefined
                      }
                      onSelect={discount => updateItemDiscount(li.id, discount)}
                    />
                  </View>

                  <View className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                    <View className="flex-row justify-between mb-1">
                      <Text className="text-sm text-gray-600 dark:text-gray-400">Purchase Total</Text>
                      <Text className="text-sm font-medium text-gray-900 dark:text-white">
                        ₹{(li.unitFinalPurchasePrice * li.quantity).toLocaleString()}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-sm text-gray-600 dark:text-gray-400">Sale Total</Text>
                      <Text className="text-sm font-medium text-gray-900 dark:text-white">
                        ₹{lineSaleTotal.toLocaleString()}
                      </Text>
                    </View>
                    {li.discount && ['APPROVED', 'MODIFIED'].includes(li.discount.status || '') && (
                      <View className="flex-row justify-between mt-1">
                        <Text className="text-sm text-gray-600 dark:text-gray-400">Discount Applied</Text>
                        <Text className="text-sm font-medium text-green-600 dark:text-green-400">
                          {li.discount.discountType === 'PERCENTAGE'
                            ? `${li.discount.companyDiscount || li.discount.shopDiscount || 0}%`
                            : `₹${li.discount.companyDiscount || li.discount.shopDiscount || 0}`}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}

            {errors.salePrice && (
              <View className="flex-row items-center mt-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.salePrice}</Text>
              </View>
            )}

            {/* Summary Totals */}
            <View className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <View className="flex-row justify-between mb-2">
                <Text className="text-sm text-gray-600 dark:text-gray-400">Purchase Subtotal</Text>
                <Text className="text-base font-medium text-gray-900 dark:text-white">
                  ₹{purchaseSubtotal.toLocaleString()}
                </Text>
              </View>
              <View className="flex-row justify-between mb-2">
                <Text className="text-sm text-gray-600 dark:text-gray-400">Sale Subtotal</Text>
                <Text className="text-base font-medium text-gray-900 dark:text-white">
                  ₹{saleSubtotal.toLocaleString()}
                </Text>
              </View>
              <View className="flex-row justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                <Text className="text-base font-semibold text-gray-900 dark:text-white">Net Profit</Text>
                <Text
                  className={`text-lg font-bold ${
                    net >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  ₹{net.toLocaleString()}
                </Text>
              </View>
            </View>
          </View>

          {/* Payment Method */}
          <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 mb-4">
            <Text className="text-base font-semibold text-gray-900 dark:text-white mb-4">Payment Method</Text>

            <View className="flex-row space-x-3">
              {Object.values(PaymentMethod).map(method => (
                <Pressable
                  key={method}
                  className={`flex-1 p-3 border rounded-lg ${
                    formData.paymentMethod === method
                      ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500 dark:border-blue-600'
                      : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600'
                  }`}
                  onPress={() =>
                    setFormData({
                      paymentMethod: method,
                      cardDetails:
                        method === PaymentMethod.CARD
                          ? formData.cardDetails || {
                              cardBank: '',
                              cardHolderName: '',
                              cardNumber: '',
                              cardType: 'VISA',
                              cvv: '',
                              expiryDate: '',
                            }
                          : null,
                    })
                  }
                >
                  <Text
                    className={`text-center text-sm font-medium ${
                      formData.paymentMethod === method
                        ? 'text-blue-700 dark:text-blue-400'
                        : 'text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {method}
                  </Text>
                </Pressable>
              ))}
            </View>

            {errors.paymentMethod && (
              <View className="flex-row items-center mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.paymentMethod}</Text>
              </View>
            )}

            {/* Card Details */}
            {formData.paymentMethod === PaymentMethod.CARD && (
              <View className="mt-4">
                <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Card Type</Text>
                <View className="border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 mb-3">
                  <Picker
                    selectedValue={formData.cardDetails?.cardType || 'VISA'}
                    onValueChange={value =>
                      setFormData({
                        cardDetails: {
                          ...(formData.cardDetails || {
                            cardBank: '',
                            cardHolderName: '',
                            cardNumber: '',
                            cvv: '',
                            expiryDate: '',
                          }),
                          cardType: value as any,
                        },
                      })
                    }
                    style={{ color: isDark ? '#FFFFFF' : '#000000', height: 50 }}
                  >
                    {cardTypes.map(t => (
                      <Picker.Item key={t} label={t} value={t} />
                    ))}
                  </Picker>
                </View>
                <InputField
                  placeholder="Card Number (12 digits)"
                  value={formData.cardDetails?.cardNumber || ''}
                  onChangeText={v => setFormData({ cardDetails: { ...(formData.cardDetails as any), cardNumber: v } })}
                  keyboardType="numeric"
                  maxLength={12}
                  required
                  ref={cardNumberRef}
                />
                <InputField
                  placeholder="Card Holder Name"
                  value={formData.cardDetails?.cardHolderName || ''}
                  onChangeText={v =>
                    setFormData({ cardDetails: { ...(formData.cardDetails as any), cardHolderName: v } })
                  }
                  required
                  ref={cardHolderNameRef}
                />
                <InputField
                  placeholder="Card Bank Name"
                  value={formData.cardDetails?.cardBank || ''}
                  onChangeText={v => setFormData({ cardDetails: { ...(formData.cardDetails as any), cardBank: v } })}
                  required
                  ref={cardBankRef}
                />
                <InputField
                  placeholder="Expiry Date (MM/YY)"
                  value={formData.cardDetails?.expiryDate || ''}
                  onChangeText={v => setFormData({ cardDetails: { ...(formData.cardDetails as any), expiryDate: v } })}
                  maxLength={5}
                  required
                  ref={expiryDateRef}
                />
                <InputField
                  placeholder="CVV (3 digits)"
                  value={formData.cardDetails?.cvv || ''}
                  onChangeText={v => setFormData({ cardDetails: { ...(formData.cardDetails as any), cvv: v } })}
                  keyboardType="numeric"
                  maxLength={3}
                  required
                  ref={cvvRef}
                />
                {errors.card && (
                  <View className="flex-row items-center mt-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                    <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                    <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.card}</Text>
                  </View>
                )}
              </View>
            )}

            {/* UPI Details */}
            {formData.paymentMethod === PaymentMethod.UPI && (
              <View className="mt-4">
                <InputField
                  placeholder="UPI ID"
                  value={formData.upiId}
                  onChangeText={v => setFormData({ upiId: v })}
                  required
                  ref={upiIdRef}
                />
                {errors.upiId && (
                  <View className="flex-row items-center mt-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                    <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                    <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.upiId}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Fixed Bottom Button */}
      <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-4 py-4">
        <Button
          title={loading ? 'Creating Sale...' : 'Create Sale'}
          variant="primary"
          size="small"
          onPress={() => {
            Keyboard.dismiss();
            handleSubmit();
          }}
          disabled={loading || !lineItems.length}
          loading={loading}
        />
      </View>
    </SafeAreaView>
  );
}
