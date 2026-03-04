import { useMemo, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { View, Text, TextInput, Pressable, Modal, FlatList } from 'react-native';

import type { LeadSource, PreferredPaymentMethod, PurchaseTimeline } from '@/types/crm/lead.types';

import { notifyError, notifySuccess } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import leadsService from '@/services/crm/leads.service';
import customersService from '@/services/crm/customers.service';
import { Button } from '@/components/ui/Button';
import { CustomerSelector } from '@/components/sale/CustomerSelector';
import { AddCustomerModal } from '@/components/sale/AddCustomerModal';
import { PickerField, PickerModal } from '@/components/ui/PickerModal';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';

const preferredPaymentItems: { label: string; value: PreferredPaymentMethod }[] = [
  { label: 'Credit Card', value: 'CREDIT_CARD' },
  { label: 'Debit Card', value: 'DEBIT_CARD' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Net Banking', value: 'NET_BANKING' },
  { label: 'EMI', value: 'EMI' },
  { label: 'Other', value: 'OTHER' },
];

const leadSourceItems: { label: string; value: LeadSource }[] = [
  { label: 'Website Form', value: 'WEBSITE_FORM' },
  { label: 'WhatsApp Message', value: 'WHATSAPP_MESSAGE' },
  { label: 'Instagram DM', value: 'INSTAGRAM_DM' },
  { label: 'Facebook Ad', value: 'FACEBOOK_AD' },
  { label: 'Phone Call', value: 'PHONE_CALL' },
  { label: 'Walk-in Entry', value: 'WALK_IN_ENTRY' },
  { label: 'Referral', value: 'REFERRAL' },
];

const purchaseTimelineItems: { label: string; value: PurchaseTimeline }[] = [
  { label: 'Immediate', value: 'IMMEDIATE' },
  { label: 'Within 7 Days', value: 'WITHIN_7_DAYS' },
  { label: 'Within 30 Days', value: 'WITHIN_30_DAYS' },
  { label: 'Within 90 Days', value: 'WITHIN_90_DAYS' },
  { label: 'Exploring', value: 'EXPLORING' },
  { label: 'Unknown', value: 'UNKNOWN' },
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

type FormErrors = {
  contact?: string;
  leadSource?: string;
  nextFollowUp?: string;
};

export function AddLeadForm({ onSuccessNavigate }: Props) {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [customerId, setCustomerId] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource | ''>('WALK_IN_ENTRY');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState<string>();
  const [assignedEmployeeName, setAssignedEmployeeName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState<PreferredPaymentMethod | ''>('');
  const [preferredPaymentBank, setPreferredPaymentBank] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [budgetNotes, setBudgetNotes] = useState('');
  const [purchaseTimeline, setPurchaseTimeline] = useState<PurchaseTimeline | ''>('');
  const [qualificationNotes, setQualificationNotes] = useState('');
  const [isDecisionMaker, setIsDecisionMaker] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [paymentPickerVisible, setPaymentPickerVisible] = useState(false);
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);
  const [timelinePickerVisible, setTimelinePickerVisible] = useState(false);
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState('');
  const [phonesLoading, setPhonesLoading] = useState(false);
  const [phones, setPhones] = useState<NewPhoneOption[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<NewPhoneOption | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const selectedPaymentLabel = useMemo(
    () => preferredPaymentItems.find(item => item.value === preferredPaymentMethod)?.label,
    [preferredPaymentMethod],
  );
  const selectedLeadSourceLabel = useMemo(
    () => leadSourceItems.find(item => item.value === leadSource)?.label,
    [leadSource],
  );
  const selectedTimelineLabel = useMemo(
    () => purchaseTimelineItems.find(item => item.value === purchaseTimeline)?.label,
    [purchaseTimeline],
  );

  const needsBankName = ['CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'].includes(preferredPaymentMethod);

  const loadCustomerDetails = async (id: string) => {
    if (!accessToken || !id) return;
    try {
      const response = await customersService.getById<any>(id, { accessToken });
      const customer = response?.data?.data || response?.data?.customer;
      setCustomerName(customer?.name || '');
      setCustomerPhone(customer?.phoneNumber || '');
      setCustomerEmail(customer?.email || '');
      setCustomerCity(customer?.city || '');
      setCustomerAddress(customer?.address || '');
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
      const list = response?.data?.newPhones || response?.data?.data?.newPhones || response?.data?.data || [];
      setPhones(
        Array.isArray(list)
          ? list.map((p: any) => ({
              id: p.id,
              brand: p.brand,
              model: p.model,
              baseColor: p.baseColor,
            }))
          : [],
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
    if (errors.contact) setErrors(prev => ({ ...prev, contact: undefined }));
    loadCustomerDetails(id);
  };

  const clearSelectedCustomer = () => {
    setCustomerId('');
  };

  const validate = () => {
    const next: FormErrors = {};
    if (!customerId.trim() && !(customerName.trim() && customerPhone.trim())) {
      next.contact = 'Select an existing customer or enter name and phone';
    }
    if (!leadSource) {
      next.leadSource = 'Lead source is required';
    }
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
          ...(customerId.trim()
            ? { customerId: Number(customerId) }
            : {
                customer: {
                  name: customerName.trim(),
                  phoneNumber: customerPhone.trim(),
                  ...(customerEmail.trim() ? { email: customerEmail.trim() } : {}),
                  ...(customerCity.trim() ? { city: customerCity.trim() } : {}),
                  ...(customerAddress.trim() ? { address: customerAddress.trim() } : {}),
                },
              }),
          leadSource: leadSource || 'WALK_IN_ENTRY',
          ownerId: assignedEmployeeId ? Number(assignedEmployeeId) : undefined,
          inventoryType: selectedPhone ? 'NEW_PHONE' : undefined,
          inventoryId: selectedPhone?.id,
          brand: brand || selectedPhone?.brand || undefined,
          model: model || selectedPhone?.model || undefined,
          color: color || selectedPhone?.baseColor || undefined,
          nextFollowUp: nextFollowUp || undefined,
          preferredPaymentMethod: preferredPaymentMethod || undefined,
          preferredPaymentBank: preferredPaymentBank || undefined,
          budgetMin: budgetMin ? Number(budgetMin) : undefined,
          budgetMax: budgetMax ? Number(budgetMax) : undefined,
          budgetNotes: budgetNotes || undefined,
          purchaseTimeline: purchaseTimeline || undefined,
          isDecisionMaker: typeof isDecisionMaker === 'boolean' ? isDecisionMaker : undefined,
          qualificationNotes: qualificationNotes || undefined,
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
      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 my-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Lead Intake</Text>
        <Text className="text-xs text-gray-500 dark:text-gray-400">
          Create a lead from a new contact or attach it to an existing customer. Lead source, owner, and qualification
          details are tracked here.
        </Text>
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Contact</Text>

        <CustomerSelector selectedCustomerId={customerId} onSelect={onSelectCustomer} isDark={isDark} />
        {!!customerId && (
          <Pressable className="mt-2" onPress={clearSelectedCustomer}>
            <Text className="text-xs text-violet-600 dark:text-violet-400">Use manual contact fields instead</Text>
          </Pressable>
        )}
        {!!errors.contact && <Text className="text-xs text-rose-500 mt-2">{errors.contact}</Text>}

        <Button
          title="Add New Customer"
          variant="secondary"
          size="small"
          onPress={() => setCustomerModalVisible(true)}
          icon="plus"
          style={{ marginTop: 12 }}
        />

        <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4 mb-2">
          Manual Contact Details
        </Text>
        <TextInput
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Contact name"
          placeholderTextColor="#9CA3AF"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
        />
        <TextInput
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="Phone number"
          placeholderTextColor="#9CA3AF"
          keyboardType="phone-pad"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
        />
        <TextInput
          value={customerEmail}
          onChangeText={setCustomerEmail}
          placeholder="Email (optional)"
          placeholderTextColor="#9CA3AF"
          keyboardType="email-address"
          autoCapitalize="none"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
        />
        <TextInput
          value={customerCity}
          onChangeText={setCustomerCity}
          placeholder="City (optional)"
          placeholderTextColor="#9CA3AF"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
        />
        <TextInput
          value={customerAddress}
          onChangeText={setCustomerAddress}
          placeholder="Address (optional)"
          placeholderTextColor="#9CA3AF"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
        />
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Pipeline Setup</Text>

        <PickerField
          label="Lead Source"
          value={selectedLeadSourceLabel}
          onOpen={() => setSourcePickerVisible(true)}
          placeholder="Select lead source"
        />
        {!!errors.leadSource && <Text className="text-xs text-rose-500 mt-1 mb-2">{errors.leadSource}</Text>}

        <View className="mt-3">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Owner</Text>
          <EmployeeSelector
            selectedEmployee={assignedEmployeeId}
            onSelectEmployee={(employeeId, employeeName) => {
              setAssignedEmployeeId(employeeId);
              setAssignedEmployeeName(employeeName || '');
            }}
          />
          {!!assignedEmployeeName && (
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Assigned to {assignedEmployeeName}</Text>
          )}
        </View>

        <View className="mt-4">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Decision Maker?</Text>
          <View className="flex-row">
            <Button
              title="Yes"
              variant={isDecisionMaker === true ? 'primary' : 'outline'}
              size="extra-small"
              onPress={() => setIsDecisionMaker(true)}
              style={{ marginRight: 8 }}
            />
            <Button
              title="No"
              variant={isDecisionMaker === false ? 'primary' : 'outline'}
              size="extra-small"
              onPress={() => setIsDecisionMaker(false)}
              style={{ marginRight: 8 }}
            />
            <Button
              title="Unknown"
              variant={isDecisionMaker === null ? 'secondary' : 'outline'}
              size="extra-small"
              onPress={() => setIsDecisionMaker(null)}
            />
          </View>
        </View>
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Qualification</Text>
        <View className="flex-row">
          <TextInput
            value={budgetMin}
            onChangeText={setBudgetMin}
            placeholder="Budget Min"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            className="flex-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mr-2 border border-gray-200 dark:border-gray-700"
          />
          <TextInput
            value={budgetMax}
            onChangeText={setBudgetMax}
            placeholder="Budget Max"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            className="flex-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
          />
        </View>
        <TextInput
          value={budgetNotes}
          onChangeText={setBudgetNotes}
          placeholder="Budget notes (optional)"
          placeholderTextColor="#9CA3AF"
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
        />
        <View className="mt-3">
          <PickerField
            label="Purchase Timeline"
            value={selectedTimelineLabel}
            onOpen={() => setTimelinePickerVisible(true)}
            placeholder="Select timeline"
          />
        </View>
        <TextInput
          value={qualificationNotes}
          onChangeText={setQualificationNotes}
          placeholder="Qualification notes"
          placeholderTextColor="#9CA3AF"
          multiline
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700 min-h-[96px]"
        />
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Interested Product</Text>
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

        <TextInput
          placeholder="Brand"
          value={brand}
          onChangeText={setBrand}
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-4 mb-3 border border-gray-200 dark:border-gray-700"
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
          className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700"
          placeholderTextColor="#9CA3AF"
        />
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-5">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Follow-up & Preferences</Text>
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

        <View className="mt-3">
          <PickerField
            label="Preferred Payment Method (Optional)"
            value={selectedPaymentLabel}
            onOpen={() => setPaymentPickerVisible(true)}
            placeholder="Select preferred payment"
          />
        </View>
        {needsBankName && (
          <TextInput
            value={preferredPaymentBank}
            onChangeText={setPreferredPaymentBank}
            placeholder="Preferred bank"
            placeholderTextColor="#9CA3AF"
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mt-3 border border-gray-200 dark:border-gray-700"
          />
        )}
      </View>

      <Button title={saving ? 'Saving...' : 'Create Lead'} variant="primary" onPress={onSubmit} loading={saving} disabled={saving} />

      <PickerModal
        title="Preferred Payment Method"
        visible={paymentPickerVisible}
        onClose={() => setPaymentPickerVisible(false)}
        onSelect={value => setPreferredPaymentMethod(value as PreferredPaymentMethod)}
        items={preferredPaymentItems}
      />
      <PickerModal
        title="Lead Source"
        visible={sourcePickerVisible}
        onClose={() => setSourcePickerVisible(false)}
        onSelect={value => setLeadSource(value as LeadSource)}
        items={leadSourceItems}
      />
      <PickerModal
        title="Purchase Timeline"
        visible={timelinePickerVisible}
        onClose={() => setTimelinePickerVisible(false)}
        onSelect={value => setPurchaseTimeline(value as PurchaseTimeline)}
        items={purchaseTimelineItems}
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
