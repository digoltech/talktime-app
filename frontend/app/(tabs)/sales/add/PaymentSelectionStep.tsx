import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { AppSwitch } from '@/components/ui/AppSwitch';
import { useSaleForm } from '@/context/SaleFormContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { createIdempotencyKey } from '@/utils/idempotency';
import { PaymentMethod, InventoryType } from '@/types/sale.types';
import { DiscountSelector } from '@/components/sale/DiscountSelector';

const cardTypes = ['VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER'];

export default function PaymentSelectionStep() {
  const { formData, lineItems, saleSubtotal, setFormData, updateItemDiscount, updateItemSaleUnitPrice } = useSaleForm();
  const [errors, setErrors] = useState<{ paymentMethod?: string; upiId?: string; card?: string; salePrice?: string }>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { accessToken } = useAuth();
  const cartType = lineItems[0]?.type;

  const [customer, setCustomer] = useState<any>(null);
  const [whatsapp, setWhatsapp] = useState(true);
  const [discountFor, setDiscountFor] = useState('');
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const billingFingerprint = useMemo(
    () =>
      JSON.stringify({
        customerId: formData.customerId,
        items: lineItems.map(li => ({
          discountId: li.discount?.linkedDiscountId ?? li.discount?.id,
          id: li.id,
          phoneVariantId: li.phoneVariantId,
          quantity: li.quantity,
          unitSalePrice: li.unitSalePrice,
        })),
        paymentMethod: formData.paymentMethod,
      }),
    [formData.customerId, formData.paymentMethod, lineItems],
  );

  useEffect(() => {
    const config = { headers: { Authorization: `Bearer ${accessToken}` } };
    if (formData.customerId) {
      api
        .get(`/customers/${formData.customerId}`, config)
        .then(res => setCustomer(res.data.data ?? res.data.customer))
        .catch(() => setCustomer(null));
    }
  }, [accessToken, formData.customerId]);

  const validate = () => {
    const newErr: typeof errors = {};
    if (!formData.paymentMethod) newErr.paymentMethod = 'Select a payment method';
    if (!cartType) newErr.salePrice = 'Add at least one inventory item';

    const mixedTypes = lineItems.some(li => li.type !== cartType);
    if (mixedTypes) {
      newErr.salePrice = 'Use a single inventory type per sale';
    }

    const badOldPhoneQty = lineItems.find(li => li.type === InventoryType.OLD_PHONE && Number(li.quantity) !== 1);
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
      notifyError('Please correct highlighted issues', { title: 'Validation Error' });
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (submittingRef.current || loading) return;
    if (!validate()) return;
    submittingRef.current = true;
    try {
      setLoading(true);

      if (!idempotencyKeyRef.current || idempotencyKeyRef.current.fingerprint !== billingFingerprint) {
        idempotencyKeyRef.current = {
          fingerprint: billingFingerprint,
          key: createIdempotencyKey('sale'),
        };
      }
      const idempotencyKey = idempotencyKeyRef.current.key;
      const requestHeaders = {
        Authorization: `Bearer ${accessToken}`,
        'Idempotency-Key': idempotencyKey,
      };

      const basePayload = {
        cardDetails: formData.paymentMethod === PaymentMethod.CARD ? formData.cardDetails : undefined,
        customerId: Number(formData.customerId),
        paymentMethod: formData.paymentMethod,
        upiId: formData.paymentMethod === PaymentMethod.UPI ? formData.upiId : undefined,
      };

      let res: any;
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

        res = await api.post('/sales/old-phone/bulk', payload, {
          headers: requestHeaders,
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

        res = await api.post('/sales/new-phone/bulk', payload, {
          headers: requestHeaders,
        });
      } else {
        throw new Error('Unsupported inventory type');
      }

      idempotencyKeyRef.current = null;
      notifySuccess('Success', 'Sale created successfully');
      if (whatsapp && customer?.phoneNumber) {
        const text = `Thank you! Your bill of ₹${saleSubtotal.toLocaleString('en-IN')} is paid by ${formData.paymentMethod}.`;
        const phone = String(customer.phoneNumber).slice(-10);
        Linking.openURL(`https://wa.me/91${phone}?text=${encodeURIComponent(text)}`).catch(() => undefined);
      }
      const first = lineItems[0];
      router.replace({
        params: {
          billNo: (res?.data?.sales ?? []).map((s: any) => `#${s.id}`).join(', '),
          method: formData.paymentMethod,
          mobile: customer?.phoneNumber ?? '',
          name: customer?.name ?? '',
          phone: lineItems.map(li => li.name).join(lineItems.length === 1 ? ' · ' : ', '),
          stock:
            lineItems.length === 1 && first.stock != null
              ? `${first.stock} → ${first.stock - first.quantity} left`
              : '',
          total: String(saleSubtotal),
        },
        pathname: '/sales/add/SaleSuccessStep',
      });
    } catch (error: any) {
      console.error('Error creating sale:', error);
      const msg = error?.response?.data?.message || error?.message || 'Failed to create sale. Please try again.';
      notifyError(msg, { title: 'Error' });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const isDark = false;
  const soft = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };
  const box = 'h-12 px-4 mb-3 rounded-2xl bg-white dark:bg-gray-900 text-[15px] text-[#15121F] dark:text-white';
  const ink = 'text-[#15121F] dark:text-white';
  const methods = [
    { icon: 'cash', name: 'Cash', value: PaymentMethod.CASH },
    { icon: 'qrcode', name: 'UPI', value: PaymentMethod.UPI },
    { icon: 'credit-card-outline', name: 'Card', value: PaymentMethod.CARD },
  ] as const;
  const cardFields = [
    ['cardNumber', 'Card number (12 digits)'],
    ['cardHolderName', 'Card holder name'],
    ['cardBank', 'Bank'],
    ['expiryDate', 'Expiry (MM/YY)'],
    ['cvv', 'CVV'],
  ] as const;
  const details: any = formData.cardDetails ?? {};
  const setCard = (key: string, value: string) =>
    setFormData({ cardDetails: { cardType: 'VISA', ...details, [key]: value } as any });
  const error = Object.values(errors).filter(Boolean).join(' · ');
  const method = methods.find(m => m.value === formData.paymentMethod);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Text onPress={() => router.back()} className="w-14 text-[15px] font-bold text-[#5B4BFF]">
            Back
          </Text>
          <Text className={`text-base font-bold ${ink}`}>New bill</Text>
          <Text className="w-14 text-right font-bold text-[#6B6780]">3 / 3</Text>
        </View>
        <View className="flex-row justify-between my-4">
          {[1, 2, 3].map(step => (
            <View key={step} className="w-[32%] h-1 rounded-full bg-[#5B4BFF]" />
          ))}
        </View>

        <View style={soft} className="mb-4 rounded-3xl bg-white dark:bg-gray-900">
          {!!customer && (
            <View className="flex-row items-center p-3.5 border-b border-[#F0EFF5] dark:border-gray-800">
              <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#EEECFF]">
                <Text className="font-bold text-[#5B4BFF]">
                  {String(customer.name)
                    .split(' ')
                    .map(w => w[0])
                    .slice(0, 2)
                    .join('')}
                </Text>
              </View>
              <View>
                <Text className={`text-[15px] font-bold ${ink}`}>{customer.name}</Text>
                <Text className="text-[13px] text-[#6B6780]">
                  {`${String(customer.phoneNumber).slice(0, 2)}XXX XX${String(customer.phoneNumber).slice(-3)}`}
                </Text>
              </View>
            </View>
          )}
          {lineItems.map(li => {
            const price =
              li.type === InventoryType.NEW_PHONE
                ? (li.unitSalePrice ?? li.unitFinalPurchasePrice)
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
                : !(li.unitSalePrice ?? li.unitFinalPurchasePrice) ||
                    (li.unitSalePrice ?? li.unitFinalPurchasePrice) <= 0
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
              <View key={li.id}>
                <View className="flex-row items-center p-3.5 border-b border-[#F0EFF5] dark:border-gray-800">
                  <View className="w-11 h-11 mr-3 rounded-2xl items-center justify-center bg-[#F3F2F8] dark:bg-gray-800">
                    <Feather name="smartphone" size={20} color="#5B4BFF" />
                  </View>
                  <View className="flex-1 mr-2">
                    <Text className={`text-[15px] font-bold ${ink}`}>{li.name}</Text>
                    <Text className="text-[13px] text-[#6B6780]">
                      {[`Qty ${li.quantity}`].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text className={`text-[15px] font-bold ${ink}`}>
                    ₹{(price * li.quantity).toLocaleString('en-IN')}
                  </Text>
                </View>
                {li.type === InventoryType.OLD_PHONE && (
                  <TextInput
                    value={li.unitSalePrice ? String(li.unitSalePrice) : ''}
                    onChangeText={v => updateItemSaleUnitPrice(li.id, v)}
                    placeholder="Sale price"
                    keyboardType="numeric"
                    className={`h-11 px-3 m-3 rounded-xl bg-[#F3F2F8] dark:bg-gray-800 ${ink}`}
                  />
                )}
                <Pressable
                  onPress={() => setDiscountFor(discountFor === li.id ? '' : li.id)}
                  className="flex-row items-center p-3.5"
                >
                  <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#E8F5EC]">
                    <Feather name="tag" size={18} color="#1E8E4A" />
                  </View>
                  <View className="flex-1">
                    <Text className={`text-[15px] font-bold ${ink}`}>Discount</Text>
                    <Text className="text-[13px] text-[#1E8E4A]">
                      {!li.discount
                        ? 'Tap to add'
                        : ['APPROVED', 'MODIFIED'].includes(li.discount.status || '')
                          ? 'Approved by manager'
                          : 'Waiting for manager'}
                    </Text>
                  </View>
                  {price * li.quantity > lineSaleTotal && (
                    <Text className="text-[15px] font-bold text-[#1E8E4A]">
                      − ₹{(price * li.quantity - lineSaleTotal).toLocaleString('en-IN')}
                    </Text>
                  )}
                </Pressable>
                {discountFor === li.id && (
                  <View className="px-3 pb-3">
                    <DiscountSelector
                      inventoryType={li.type}
                      inventoryId={li.id}
                      storeId={li.storeId ? String(li.storeId) : undefined}
                      originalPrice={
                        li.type === InventoryType.OLD_PHONE
                          ? li.unitSalePrice
                          : (li.unitSalePrice ?? li.unitFinalPurchasePrice)
                      }
                      phoneVariantId={li.phoneVariantId}
                      isDark={isDark}
                      selectedDiscount={li.discount}
                      canCreateNew={!discountBlockedReason}
                      createDisabledReason={discountBlockedReason}
                      pricingRoute={oldPhonePricePending ? `/(tabs)/oldPhone/OldPhoneProfile?id=${li.id}` : undefined}
                      onSelect={discount => updateItemDiscount(li.id, discount)}
                    />
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <Text className="mb-2 text-sm font-semibold text-[#6B6780]">How did they pay?</Text>
        <View className="flex-row justify-between mb-4">
          {methods.map(m => {
            const on = method?.value === m.value;
            return (
              <Pressable
                key={m.value}
                onPress={() => {
                  setFormData({ paymentMethod: m.value });
                  if (m.value === PaymentMethod.CARD && !formData.cardDetails) setCard('cardType', 'VISA');
                }}
                style={soft}
                className={`w-[31.5%] h-[76px] items-center justify-center rounded-3xl border-2 bg-white dark:bg-gray-900 ${on ? 'border-[#5B4BFF]' : 'border-transparent'}`}
              >
                <MaterialCommunityIcons name={m.icon} size={23} color={on ? '#5B4BFF' : '#3A3650'} />
                <Text className={`mt-1.5 text-sm font-bold ${ink}`}>{m.name}</Text>
                {on && (
                  <View className="absolute top-1.5 right-1.5 w-[18px] h-[18px] rounded-full items-center justify-center bg-[#5B4BFF]">
                    <Feather name="check" size={12} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {formData.paymentMethod === PaymentMethod.UPI && (
          <View>
            <Text className="mb-2 text-[13px] font-semibold text-[#6B6780]">UPI ID or mobile</Text>
            <TextInput
              value={formData.upiId}
              onChangeText={v => setFormData({ upiId: v })}
              placeholder="UPI ID or mobile"
              autoCapitalize="none"
              className={box}
            />
          </View>
        )}
        {formData.paymentMethod === PaymentMethod.CARD && (
          <View>
            <View className="flex-row flex-wrap mb-3">
              {cardTypes.map(type => (
                <Text
                  key={type}
                  onPress={() => setCard('cardType', type)}
                  className={`px-4 py-2 mr-2 mb-2 rounded-full text-xs font-bold ${details.cardType === type ? 'bg-[#5B4BFF] text-white' : `bg-white dark:bg-gray-900 ${ink}`}`}
                >
                  {type}
                </Text>
              ))}
            </View>
            {cardFields.map(([key, name]) => (
              <TextInput
                key={key}
                value={details[key] ?? ''}
                onChangeText={v => setCard(key, v)}
                placeholder={name}
                secureTextEntry={key === 'cvv'}
                className={box}
              />
            ))}
          </View>
        )}
        <View style={soft} className="flex-row items-center p-3.5 rounded-3xl bg-white dark:bg-gray-900">
          <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#E8F5EC]">
            <Feather name="message-circle" size={18} color="#1E8E4A" />
          </View>
          <Text className={`flex-1 text-[15px] font-bold ${ink}`}>Send bill on WhatsApp</Text>
          <AppSwitch accessibilityLabel="Send bill on WhatsApp" value={whatsapp} onValueChange={setWhatsapp} />
        </View>
      </ScrollView>

      <View className="px-5 pt-2 pb-4">
        {!!error && <Text className="mb-2 text-sm text-red-600">{error}</Text>}
        <View className="flex-row items-end justify-between mb-2">
          <Text className="font-bold text-[#6B6780]">Total</Text>
          <Text className={`text-[28px] font-extrabold ${ink}`}>₹{saleSubtotal.toLocaleString('en-IN')}</Text>
        </View>
        <Pressable
          disabled={loading}
          onPress={handleSubmit}
          className="h-[52px] rounded-full items-center justify-center bg-[#5B4BFF]"
        >
          <Text className="text-base font-bold text-white">
            {loading
              ? 'Saving…'
              : `Received ₹${saleSubtotal.toLocaleString('en-IN')}${method ? ` by ${method.name}` : ''}`}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
