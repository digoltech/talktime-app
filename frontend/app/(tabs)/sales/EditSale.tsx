import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import { Picker } from '@react-native-picker/picker';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, Pressable, View, Text, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { VariantSelector } from '@/components/sale/VariantSelector';
import { CustomerSelector } from '@/components/sale/CustomerSelector';
import { DiscountSelector } from '@/components/sale/DiscountSelector';
import { InventorySelector } from '@/components/sale/InventorySelector';
import { Sale, Discount, InventoryType, PaymentMethod, SaleStatus } from '@/types/sale.types';

interface CardDetails {
  cvv: string;
  cardBank: string;
  cardType: string;
  cardNumber: string;
  expiryDate: string;
  cardHolderName?: string;
}

interface SaleFormData {
  upiId: string;
  quantity: string;
  customerId: string;
  discountId: string;
  inventoryId: string;
  phoneVariantId: string;
  cardDetails: CardDetails | null;
  inventoryType: InventoryType | '';
  paymentMethod: PaymentMethod | '';
}

const cardTypes = ['VISA', 'MASTERCARD', 'AMEX', 'RUPAY', 'OTHER'];

export default function EditSaleScreen() {
  const [sale, setSale] = useState<Sale | null>(null);
  const [selectedDiscount, setSelectedDiscount] = useState<Discount | undefined>(undefined);
  const [formData, setFormData] = useState<SaleFormData>({
    cardDetails: null,
    customerId: '',
    discountId: '',
    inventoryId: '',
    inventoryType: '',
    paymentMethod: '',
    phoneVariantId: '',
    quantity: '1',
    upiId: '',
  });
  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [errors, setErrors] = useState<
    Partial<
      Record<
        keyof SaleFormData | 'cardType' | 'cardNumber' | 'expiryDate' | 'cvv' | 'cardBank' | 'cardHolderName',
        string
      >
    >
  >({});
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  const cardBankRef = useRef<TextInput>(null);
  const cardHolderNameRef = useRef<TextInput>(null);
  const cardTypeRef = useRef<Picker<string>>(null);
  const cardNumberRef = useRef<TextInput>(null);
  const expiryDateRef = useRef<TextInput>(null);
  const cvvRef = useRef<TextInput>(null);
  const upiIdRef = useRef<TextInput>(null);
  const quantityRef = useRef<TextInput>(null);

  useEffect(() => {
    const fetchSale = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/sales/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const saleData = response.data.sale;
        setSale(saleData);
        setFormData({
          cardDetails: saleData.cardDetails
            ? {
                cardBank: saleData.cardDetails.cardBank || '',
                cardHolderName: saleData.cardDetails.cardHolderName || '',
                cardNumber: saleData.cardDetails.cardNumber || '',
                cardType: saleData.cardDetails.cardType || 'VISA',
                cvv: saleData.cardDetails.cvv || '',
                expiryDate: saleData.cardDetails.expiryDate || '',
              }
            : null,
          customerId: saleData.customer.id.toString(),
          discountId: saleData.discount?.id.toString() || '',
          inventoryId: saleData.inventoryId.toString(),
          inventoryType: saleData.inventoryType,
          paymentMethod: saleData.paymentMethod,
          phoneVariantId: saleData.phoneVariantId?.toString() || '',
          quantity: saleData.quantity.toString(),
          upiId: saleData.upiId || '',
        });
        setSelectedDiscount(saleData.discount || undefined);
        setStatus(saleData.status);
      } catch (error: any) {
        notifyError('Failed to load sale details', { title: 'Error' });
        if (error.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push('/(tabs)/sales');
        }
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchSale();
    }
  }, [accessToken, id]);

  const handleInputChange = (key: keyof SaleFormData, value: string | CardDetails) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const handleCardDetailsChange = (field: keyof CardDetails, value: string) => {
    setFormData(prev => ({
      ...prev,
      cardDetails: prev.cardDetails
        ? { ...prev.cardDetails, [field]: value }
        : {
            cardBank: '',
            cardHolderName: '',
            cardNumber: '',
            cardType: 'VISA',
            cvv: '',
            expiryDate: '',
            [field]: value,
          },
    }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleInventorySelect = (type: InventoryType | '', inventoryId: string, phoneVariantId?: string) => {
    setFormData(prev => ({
      ...prev,
      discountId: '',
      inventoryId,
      inventoryType: type,
      phoneVariantId: phoneVariantId || '',
    }));
    setSelectedDiscount(undefined);
    setErrors(prev => ({ ...prev, inventoryId: '', inventoryType: '', phoneVariantId: '' }));
  };

  const validateForm = () => {
    const newErrors: Partial<
      Record<
        keyof SaleFormData | 'cardType' | 'cardNumber' | 'cardHolderName' | 'cardBank' | 'expiryDate' | 'cvv',
        string
      >
    > = {};
    if (!formData.customerId) newErrors.customerId = 'Customer is required';
    if (!formData.inventoryType) newErrors.inventoryType = 'Inventory type is required';
    if (!formData.inventoryId) newErrors.inventoryId = 'Inventory item is required';
    if (!formData.paymentMethod) newErrors.paymentMethod = 'Payment method is required';
    if (formData.paymentMethod === PaymentMethod.CARD) {
      if (!formData.cardDetails?.cardType) newErrors.cardType = 'Card type is required';
      if (!formData.cardDetails?.cardNumber || !/^\d{12}$/.test(formData.cardDetails.cardNumber)) {
        newErrors.cardNumber = 'Card number must be 12 digits';
      }
      if (!formData.cardDetails?.cardHolderName) newErrors.cardHolderName = 'Card holder name is required';
      if (!formData.cardDetails?.cardBank) newErrors.cardBank = 'Card bank name is required';
      if (!formData.cardDetails?.expiryDate || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(formData.cardDetails.expiryDate)) {
        newErrors.expiryDate = 'Invalid expiry date (MM/YY)';
      }
      if (!formData.cardDetails?.cvv || !/^\d{3}$/.test(formData.cardDetails.cvv)) {
        newErrors.cvv = 'CVV must be 3 digits';
      }
    }
    if (formData.paymentMethod === PaymentMethod.UPI && !formData.upiId) {
      newErrors.upiId = 'UPI ID is required';
    }
    if (!formData.quantity || Number(formData.quantity) <= 0) {
      newErrors.quantity = 'Quantity must be greater than 0';
    }
    if (formData.inventoryType === InventoryType.OLD_PHONE && Number(formData.quantity) !== 1) {
      newErrors.quantity = 'Old phone quantity must be 1';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      notifyError('Please fill in all required fields', { title: 'Validation Error' });
      return;
    }
    try {
      setLoading(true);
      const payload = {
        cardDetails: formData.paymentMethod === PaymentMethod.CARD ? formData.cardDetails : null,
        discountId: formData.discountId ? Number(formData.discountId) : null,
        paymentMethod: formData.paymentMethod,
        phoneVariantId: formData.phoneVariantId ? Number(formData.phoneVariantId) : null,
        quantity: Number(formData.quantity),
        status: status || undefined,
        upiId: formData.paymentMethod === PaymentMethod.UPI ? formData.upiId : null,
      };
      const response = await api.patch(`/sales/${id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Sale Updated', response.data.message || 'Sale updated successfully');
      router.push(`/(tabs)/sales/SaleProfile?id=${id}`);
    } catch (error: any) {
      notifyError('Failed to update sale', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/sales/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Sale Deleted', 'Sale deleted successfully');
      router.push('/(tabs)/sales');
    } catch (error: any) {
      notifyError('Failed to delete sale', { title: 'Error' });
    }
  };

  const showDeleteConfirmation = () => setModalVisible(true);
  const confirmDelete = () => {
    setModalVisible(false);
    handleDelete();
  };

  if (loading) return <DetailSkeleton />;



  if (!sale) {
    return null;
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center justify-between px-4 pt-12">
          <Pressable
            onPress={() => router.back()}
            className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center shadow-sm"
          >
            <FontAwesome name="arrow-left" size={20} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>
          <View className="flex-1 items-center">
            <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">Sale Details</Text>
            <Text className="text-gray-500 dark:text-gray-400 text-sm mt-1">Edit Sales details</Text>
          </View>
          <View className="w-12 h-12" />
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-6">
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5">Sale Information</Text>
          <CustomerSelector
            selectedCustomerId={formData.customerId}
            onSelect={value => handleInputChange('customerId', value)}
            isDark={isDark}
          />
          {errors.customerId && <Text className="text-red-500 mb-2">{errors.customerId}</Text>}
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Inventory</Text>
          <InventorySelector
            isDark={isDark}
            selectedType={formData.inventoryType}
            setSelectedType={type => handleInputChange('inventoryType', type)}
            onAddItems={items => {
              const selected = items[0];
              if (!selected) return;
              handleInventorySelect(selected.type, selected.id);
            }}
          />
          <VariantSelector
            selectedInventoryType={formData.inventoryType}
            selectedInventoryId={formData.inventoryId}
            selectedPhoneVariantId={formData.phoneVariantId}
            onSelect={value => handleInputChange('phoneVariantId', value)}
            isDark={isDark}
          />
          {errors.inventoryType && <Text className="text-red-500 mb-2">{errors.inventoryType}</Text>}
          {errors.inventoryId && <Text className="text-red-500 mb-2">{errors.inventoryId}</Text>}
          {errors.phoneVariantId && <Text className="text-red-500 mb-2">{errors.phoneVariantId}</Text>}
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Payment Method</Text>
          <View className="flex-row space-x-4 mb-4">
            {Object.values(PaymentMethod).map(method => (
              <Pressable
                key={method}
                className={`flex-1 p-4 border-2 rounded-xl ${
                  formData.paymentMethod === method
                    ? 'bg-primary border-primary mx-2'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 ml-2 mr-2'
                }`}
                onPress={() => handleInputChange('paymentMethod', method)}
              >
                <Text
                  className={`text-center font-semibold ${
                    formData.paymentMethod === method ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {method}
                </Text>
              </Pressable>
            ))}
          </View>
          {errors.paymentMethod && <Text className="text-red-500 mb-2">{errors.paymentMethod}</Text>}
          {formData.paymentMethod === PaymentMethod.CARD && (
            <>
              <Text className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3">Card Type</Text>
              <View className="border border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 mb-4">
                <Picker
                  ref={cardTypeRef}
                  selectedValue={formData.cardDetails?.cardType || 'VISA'}
                  onValueChange={value => handleCardDetailsChange('cardType', value)}
                  style={{
                    color: isDark ? '#FFFFFF' : '#000000',
                    height: 50,
                    marginLeft: '2.5%',
                    width: '95%',
                  }}
                >
                  {cardTypes.map(type => (
                    <Picker.Item key={type} label={type} value={type} />
                  ))}
                </Picker>
              </View>
              {errors.cardType && <Text className="text-red-500 mb-2">{errors.cardType}</Text>}
              <InputField
                placeholder="Card Bank Name"
                value={formData.cardDetails?.cardBank || ''}
                onChangeText={value => handleCardDetailsChange('cardBank', value)}
                ref={cardBankRef}
                maxLength={100}
                required
              />
              {errors.cardBank && <Text className="text-red-500 mb-2">{errors.cardBank}</Text>}
              <InputField
                placeholder="Card Holder Name"
                value={formData.cardDetails?.cardHolderName || ''}
                onChangeText={value => handleCardDetailsChange('cardHolderName', value)}
                ref={cardHolderNameRef}
                maxLength={100}
                required
              />
              {errors.cardHolderName && <Text className="text-red-500 mb-2">{errors.cardHolderName}</Text>}
              <InputField
                placeholder="Card Number (12 digits)"
                value={formData.cardDetails?.cardNumber || ''}
                onChangeText={value => handleCardDetailsChange('cardNumber', value)}
                keyboardType="numeric"
                maxLength={12}
                required
                ref={cardNumberRef}
              />
              {errors.cardNumber && <Text className="text-red-500 mb-2">{errors.cardNumber}</Text>}
              <InputField
                placeholder="Expiry Date (MM/YY)"
                value={formData.cardDetails?.expiryDate || ''}
                onChangeText={value => handleCardDetailsChange('expiryDate', value)}
                maxLength={5}
                required
                ref={expiryDateRef}
              />
              {errors.expiryDate && <Text className="text-red-500 mb-2">{errors.expiryDate}</Text>}
              <InputField
                placeholder="CVV (3 digits)"
                value={formData.cardDetails?.cvv || ''}
                onChangeText={value => handleCardDetailsChange('cvv', value)}
                keyboardType="numeric"
                maxLength={3}
                required
                ref={cvvRef}
              />
              {errors.cvv && <Text className="text-red-500 mb-2">{errors.cvv}</Text>}
            </>
          )}
          {formData.paymentMethod === PaymentMethod.UPI && (
            <>
              <InputField
                placeholder="UPI ID"
                value={formData.upiId}
                onChangeText={value => handleInputChange('upiId', value)}
                required
                ref={upiIdRef}
              />
              {errors.upiId && <Text className="text-red-500 mb-2">{errors.upiId}</Text>}
            </>
          )}
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Discount</Text>
          <DiscountSelector
            selectedDiscount={selectedDiscount}
            inventoryType={formData.inventoryType}
            inventoryId={formData.inventoryId}
            phoneVariantId={formData.phoneVariantId || undefined}
            onSelect={value => {
              setSelectedDiscount(value);
              handleInputChange(
                'discountId',
                value ? String(value.linkedDiscountId ?? value.requestId ?? value.id) : '',
              );
            }}
            isDark={isDark}
          />
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Quantity</Text>
          <InputField
            placeholder="Quantity"
            value={formData.quantity}
            onChangeText={value => handleInputChange('quantity', value)}
            keyboardType="numeric"
            required
            ref={quantityRef}
          />
          {errors.quantity && <Text className="text-red-500 mb-2">{errors.quantity}</Text>}
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Status</Text>
          <View className="flex-row space-x-4 mb-4">
            {Object.values(SaleStatus).map(s => (
              <Pressable
                key={s}
                className={`flex-1 p-4 border-2 rounded-xl ${
                  status === s
                    ? 'bg-primary border-primary mx-2'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 ml-2 mr-2'
                }`}
                onPress={() => setStatus(s)}
              >
                <Text
                  className={`text-center font-semibold ${
                    status === s ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button
            title="Update Sale"
            onPress={handleSubmit}
            icon="check"
            size="medium"
            variant="success"
            style={{ marginTop: 10 }}
            disabled={loading}
          />
          <View className="mb-8 mt-8">
            <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Danger Zone</Text>
            <View className="py-4 px-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-gray-800 rounded-xl">
              <Text className="text-red-700 dark:text-red-400 font-bold text-base mb-4">
                Warning: Deleting this sale is irreversible and will restore inventory stock.
              </Text>
              <Button
                title="Delete Sale"
                onPress={showDeleteConfirmation}
                icon="trash"
                size="medium"
                variant="danger"
                style={{ marginTop: 10 }}
              />
            </View>
          </View>
        </View>
      </ScrollView>
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-11/12 max-w-md">
            <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center">Confirm Deletion</Text>
            <Text className="text-gray-600 dark:text-gray-400 mb-6 text-center">
              Are you sure you want to delete this sale? This action is irreversible.
            </Text>
            <View className="flex-row justify-between">
              <Pressable
                className="flex-1 mr-2 bg-gray-200 dark:bg-gray-700 rounded-xl p-3 shadow-sm"
                onPress={() => setModalVisible(false)}
              >
                <Text className="text-center text-gray-900 dark:text-gray-200 font-semibold">Cancel</Text>
              </Pressable>
              <Pressable className="flex-1 ml-2 bg-red-600 rounded-xl p-3 shadow-sm" onPress={confirmDelete}>
                <Text className="text-center text-white font-semibold">Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
