import { useMemo, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { View, Text, TextInput, Pressable, Modal, FlatList } from 'react-native';

import type { PreferredPaymentMethod } from '@/types/crm/lead.types';

import { notifyError, notifySuccess } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import leadsService from '@/services/crm/leads.service';
import customersService from '@/services/crm/customers.service';
import { Button } from '@/components/ui/Button';
import { CustomerSelector } from '@/components/sale/CustomerSelector';
import { AddCustomerModal } from '@/components/sale/AddCustomerModal';
import { PickerField, PickerModal } from '@/components/ui/PickerModal';

const preferredPaymentItems: { label: string; value: PreferredPaymentMethod }[] = [
  { label: 'Credit Card', value: 'CREDIT_CARD' },
  { label: 'Debit Card', value: 'DEBIT_CARD' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Net Banking', value: 'NET_BANKING' },
  { label: 'EMI', value: 'EMI' },
  { label: 'Other', value: 'OTHER' },
];

type NewPhoneOption = {
  id: number;
  brand: string;
  model: string;
  baseColor?: string;
};

type Props = {
  onSuccessNavigate: () => void;
};

export function AddLeadForm({ onSuccessNavigate }: Props) {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [customerId, setCustomerId] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState<PreferredPaymentMethod | ''>('');
  const [preferredPaymentBank, setPreferredPaymentBank] = useState('');
  const [saving, setSaving] = useState(false);
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [paymentPickerVisible, setPaymentPickerVisible] = useState(false);
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState('');
  const [phonesLoading, setPhonesLoading] = useState(false);
  const [phones, setPhones] = useState<NewPhoneOption[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<NewPhoneOption | null>(null);
  const [errors, setErrors] = useState<{ customerId?: string; nextFollowUp?: string }>({});

  const selectedPaymentLabel = useMemo(
    () => preferredPaymentItems.find(item => item.value === preferredPaymentMethod)?.label,
    [preferredPaymentMethod],
  );

  const needsBankName = ['CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'].includes(preferredPaymentMethod);

  const loadCustomerDetails = async (id: string) => {
    if (!accessToken || !id) return;
    try {
      const response = await customersService.getById<any>(id, { accessToken });
      const customer = response?.data?.data || response?.data?.customer;
      setCustomerPhone(customer?.phoneNumber || '');
      if (customer?.preferredPaymentMethod) {
        setPreferredPaymentMethod(customer.preferredPaymentMethod);
      }
      setPreferredPaymentBank(customer?.preferredPaymentBank || '');
    } catch {
      setCustomerPhone('');
    }
  };

  const loadPhoneOptions = async (search: string = '') => {
    if (!accessToken) return;
    setPhonesLoading(true);
    try {
      const response = await salesService.get<any>(
        '/newPhones',
        { params: { limit: 50, page: 1, search } },
        { accessToken },
      );
      const list = response?.data?.newPhones || [];
      setPhones(
        list.map((p: any) => ({
          id: p.id,
          brand: p.brand,
          model: p.model,
          baseColor: p.baseColor,
        })),
      );
    } catch {
      setPhones([]);
      notifyError('Failed to load mobiles', { title: 'Error' });
    } finally {
      setPhonesLoading(false);
    }
  };

  const onSelectCustomer = (id: string) => {
    setCustomerId(id);
    if (errors.customerId) setErrors(prev => ({ ...prev, customerId: undefined }));
    loadCustomerDetails(id);
  };

  const validate = () => {
    const next: { customerId?: string; nextFollowUp?: string } = {};
    if (!customerId.trim()) next.customerId = 'Customer is required';
    if (nextFollowUp && Number.isNaN(new Date(nextFollowUp).getTime())) {
      next.nextFollowUp = 'Use ISO datetime format';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async () => {
    if (!accessToken) return;
    if (!validate()) {
      notifyError('Please fix highlighted fields', { title: 'Validation error' });
      return;
    }

    setSaving(true);
    try {
      await leadsService.add(
        {
          customerId: Number(customerId),
          inventoryType: selectedPhone ? 'NEW_PHONE' : undefined,
          inventoryId: selectedPhone?.id,
          brand: brand || selectedPhone?.brand || undefined,
          model: model || selectedPhone?.model || undefined,
          color: color || selectedPhone?.baseColor || undefined,
          nextFollowUp: nextFollowUp || undefined,
          preferredPaymentMethod: preferredPaymentMethod || undefined,
          preferredPaymentBank: preferredPaymentBank || undefined,
        },
        { accessToken },
      );
      notifySuccess('Lead created');
      onSuccessNavigate();
    } catch (error) {
      notifyError(error, { title: 'Failed to create lead' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Lead Source</Text>
        <Text className="text-xs text-gray-500 dark:text-gray-400">
          Select existing customer or add new customer, then pick the mobile they are interested in.
        </Text>
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Customer</Text>

        <CustomerSelector selectedCustomerId={customerId} onSelect={onSelectCustomer} isDark={isDark} />
        {!!errors.customerId && <Text className="text-xs text-rose-500 mt-1 mb-2">{errors.customerId}</Text>}

        <Button
          title="Add New Customer"
          variant="secondary"
          size="small"
          onPress={() => setCustomerModalVisible(true)}
          icon="plus"
          style={{ marginTop: 12 }}
        />

        <Text className="text-sm font-semibold text-gray-900 dark:text-white mt-4 mb-2">Mobile Number</Text>
        <TextInput
          editable={false}
          value={customerPhone}
          placeholder="Select customer to view number"
          placeholderTextColor="#9CA3AF"
          className="bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-300 rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
        />

        <View className="mt-4">
          <PickerField
            label="Preferred Payment Method (Optional)"
            value={selectedPaymentLabel}
            onOpen={() => setPaymentPickerVisible(true)}
            placeholder="Select preferred payment"
          />
          {!!preferredPaymentMethod && (
            <Pressable
              onPress={() => {
                setPreferredPaymentMethod('');
                setPreferredPaymentBank('');
              }}
            >
              <Text className="text-xs text-violet-600 dark:text-violet-400">Clear selection</Text>
            </Pressable>
          )}
        </View>

        {needsBankName && (
          <View className="mt-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Preferred Bank (Optional)</Text>
            <TextInput
              value={preferredPaymentBank}
              onChangeText={setPreferredPaymentBank}
              placeholder="Bank name"
              placeholderTextColor="#9CA3AF"
              className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
            />
          </View>
        )}
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Interested Mobile</Text>
        <Pressable
          onPress={() => {
            setPhoneModalVisible(true);
            loadPhoneOptions(phoneSearch);
          }}
          className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
        >
          <Text className={selectedPhone ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}>
            {selectedPhone
              ? `${selectedPhone.brand} ${selectedPhone.model}${selectedPhone.baseColor ? ` • ${selectedPhone.baseColor}` : ''}`
              : 'Select mobile customer is interested in'}
          </Text>
        </Pressable>

        {!!selectedPhone && (
          <Pressable
            className="mt-2"
            onPress={() => {
              setSelectedPhone(null);
              setBrand('');
              setModel('');
              setColor('');
            }}
          >
            <Text className="text-xs text-violet-600 dark:text-violet-400">Clear mobile selection</Text>
          </Pressable>
        )}

        <Text className="text-sm font-semibold text-gray-900 dark:text-white mt-4 mb-2">Brand (optional)</Text>
        <TextInput
          placeholder="Brand"
          value={brand}
          onChangeText={setBrand}
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Model"
          value={model}
          onChangeText={setModel}
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Color"
          value={color}
          onChangeText={setColor}
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Next follow-up (ISO datetime)"
          value={nextFollowUp}
          onChangeText={text => {
            setNextFollowUp(text);
            if (errors.nextFollowUp) setErrors(prev => ({ ...prev, nextFollowUp: undefined }));
          }}
          className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.nextFollowUp ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          placeholderTextColor="#9CA3AF"
        />
        {!!errors.nextFollowUp && <Text className="text-xs text-rose-500 mt-1">{errors.nextFollowUp}</Text>}
      </View>

      <Pressable onPress={onSubmit} disabled={saving} className="bg-violet-600 rounded-lg py-3">
        <Text className="text-center text-white font-semibold">{saving ? 'Saving...' : 'Create Lead'}</Text>
      </Pressable>

      <PickerModal
        title="Preferred Payment Method"
        visible={paymentPickerVisible}
        onClose={() => setPaymentPickerVisible(false)}
        onSelect={value => setPreferredPaymentMethod(value as PreferredPaymentMethod)}
        items={preferredPaymentItems}
      />

      <Modal visible={phoneModalVisible} animationType="slide" onRequestClose={() => setPhoneModalVisible(false)}>
        <View className="flex-1 bg-white dark:bg-gray-900 p-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white">Select Interested Mobile</Text>
            <Pressable onPress={() => setPhoneModalVisible(false)}>
              <Text className="text-violet-600 dark:text-violet-400">Close</Text>
            </Pressable>
          </View>

          <TextInput
            placeholder="Search brand/model"
            value={phoneSearch}
            onChangeText={text => {
              setPhoneSearch(text);
              loadPhoneOptions(text);
            }}
            placeholderTextColor="#9CA3AF"
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
          />

          <FlatList
            data={phones}
            keyExtractor={item => String(item.id)}
            refreshing={phonesLoading}
            onRefresh={() => loadPhoneOptions(phoneSearch)}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setSelectedPhone(item);
                  setBrand(item.brand || '');
                  setModel(item.model || '');
                  setColor(item.baseColor || '');
                  setPhoneModalVisible(false);
                }}
                className="px-4 py-3 mb-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
              >
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                  {item.brand} {item.model}
                </Text>
                {!!item.baseColor && <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">{item.baseColor}</Text>}
              </Pressable>
            )}
            ListEmptyComponent={
              <Text className="text-center text-gray-500 dark:text-gray-400 mt-8">
                {phonesLoading ? 'Loading mobiles...' : 'No mobiles found'}
              </Text>
            }
          />
        </View>
      </Modal>

      <AddCustomerModal
        visible={customerModalVisible}
        onClose={() => setCustomerModalVisible(false)}
        onCustomerAdded={id => {
          onSelectCustomer(id);
          setCustomerModalVisible(false);
        }}
        isDark={isDark}
      />
    </View>
  );
}
