import { useColorScheme } from 'nativewind';
import { useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Feather, Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { AppSwitch } from '@/components/ui/AppSwitch';
import * as C from '@/components/customers/customerKit';
import customersService from '@/services/crm/customers.service';
import activitiesService from '@/services/crm/activities.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { CrossPlatformDatePicker } from '@/components/ui/CrossPlatformDatePicker';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { formatUploadProgress, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';
import { CustomerDetails, CustomerRole, PreferredPaymentMethod } from '@/types/customer.types';

const DEFAULT_TAGS = ['Regular', 'Wants EMI', 'Apple fan'];
const PAYMENT_METHODS: PreferredPaymentMethod[] = [
  'UPI',
  'CASH',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'EMI',
  'NET_BANKING',
  'OTHER',
];

interface CustomerFormScreenProps {
  routeBase: string;
  onClose?: () => void;
  mode: 'create' | 'edit';
  onCustomerAdded?: (customerId: string) => void;
}

export function CustomerFormScreen({ mode, onClose, onCustomerAdded, routeBase }: CustomerFormScreenProps) {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const customerId = Array.isArray(id) ? id[0] : id;
  const isEdit = mode === 'edit';

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState<string>('phoneNumber');

  const [phoneNumber, setPhoneNumber] = useState('');
  const [name, setName] = useState('');
  const [whatsappSame, setWhatsappSame] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [city, setCity] = useState('');
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [showBirthdayPicker, setShowBirthdayPicker] = useState(false);

  const [availableTags, setAvailableTags] = useState<string[]>(DEFAULT_TAGS);
  const [selectedTags, setSelectedTags] = useState<string[]>(isEdit ? [] : ['Regular']);
  const [showNewTagInput, setShowNewTagInput] = useState(false);
  const [newTagText, setNewTagText] = useState('');

  // Optional collapsible details preserving existing fields & document uploads
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [role, setRole] = useState<CustomerRole>(CustomerRole.CUSTOMER);
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState<PreferredPaymentMethod | undefined>(undefined);
  const [preferredPaymentBank, setPreferredPaymentBank] = useState('');
  const [aadharCardNumber, setAadharCardNumber] = useState('');
  const [panCardNumber, setPanCardNumber] = useState('');
  const [aadharCardImageUris, setAadharCardImageUris] = useState<string[]>([]);
  const [panCardImageUris, setPanCardImageUris] = useState<string[]>([]);
  const [uploadingKind, setUploadingKind] = useState<'aadhar' | 'pan' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [errors, setErrors] = useState<{
    email?: string;
    name?: string;
    phoneNumber?: string;
    pinCode?: string;
  }>({});
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  useEffect(() => {
    if (!isEdit || !accessToken || !customerId) return;
    let active = true;

    const loadCustomer = async () => {
      try {
        setLoading(true);
        const res = await customersService.getById<any>(customerId, { accessToken });
        const data = (res.data?.data ?? res.data?.customer) as CustomerDetails | undefined;
        if (!active || !data) return;

        setName(data.name || '');
        setPhoneNumber(data.phoneNumber || '');
        setCity(data.city || '');
        setEmail(data.email || '');
        setAddress(data.address || '');
        setDistrict(data.district || '');
        setStateName(data.state || '');
        setCountry(data.country || '');
        setPinCode(data.pinCode || '');
        setRole(data.role || CustomerRole.CUSTOMER);
        setPreferredPaymentMethod(data.preferredPaymentMethod || undefined);
        setPreferredPaymentBank(data.preferredPaymentBank || '');
        setAadharCardNumber(data.identity?.aadharNumber || data.aadharCardNumber || '');
        setPanCardNumber(data.identity?.panCardNumber || data.panCardNumber || '');
      } catch (error: any) {
        notifyError(error, { fallbackMessage: 'Failed to load customer details', title: 'Error' });
        if (error?.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push(routeBase as any);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCustomer();
    return () => {
      active = false;
    };
  }, [accessToken, customerId, isEdit, routeBase, router]);

  const handleClose = () => {
    if (typeof onClose === 'function') {
      onClose();
      return;
    }
    router.back();
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]));
  };

  const handleAddCustomTag = () => {
    const trimmed = newTagText.trim();
    if (!trimmed) return;
    if (!availableTags.includes(trimmed)) {
      setAvailableTags(prev => [...prev, trimmed]);
    }
    if (!selectedTags.includes(trimmed)) {
      setSelectedTags(prev => [...prev, trimmed]);
    }
    setNewTagText('');
    setShowNewTagInput(false);
  };

  const pickIdentityImage = async (kind: 'aadhar' | 'pan') => {
    try {
      setUploadingKind(kind);
      setUploadProgress(0);
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        notifyError('Media library access is required to upload images.', { title: 'Permission needed' });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;

      const asset = result.assets[0];
      const uploaded = await uploadFileToSupabaseStorage({
        accessToken,
        bucket: 'customer-identity-documents',
        fileName: asset.fileName,
        fileNamePrefix: kind,
        fileSize: asset.fileSize,
        folder: `customers/${kind}`,
        localUri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
        onProgress: ({ progress }) => setUploadProgress(progress),
      });

      const setter = kind === 'aadhar' ? setAadharCardImageUris : setPanCardImageUris;
      setter(prev => {
        if (prev.length >= 3) {
          notifyInfo('Limit reached', 'You can add up to 3 photos.');
          return prev;
        }
        return [...prev, uploaded.publicUrl];
      });
      notifySuccess('Document uploaded');
    } catch (error) {
      notifyError(error, { title: 'Failed to upload document' });
    } finally {
      setUploadingKind(null);
      setUploadProgress(null);
    }
  };

  const validate = () => {
    const next: typeof errors = {};
    const digits = phoneNumber.replace(/\D/g, '');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPin = pinCode.trim();

    if (!/^\d{10}$/.test(digits)) {
      next.phoneNumber = 'Enter a valid 10-digit mobile number';
    }
    if (!trimmedName) {
      next.name = 'Full name is required';
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      next.email = 'Enter a valid email address';
    }
    if (trimmedPin && !/^\d{6}$/.test(trimmedPin)) {
      next.pinCode = 'Pin code must be 6 digits';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const saveMetaNoteIfAny = async (targetCustomerId: number) => {
    if (!accessToken) return;
    const parts: string[] = [];
    if (!whatsappSame && whatsappNumber.trim()) {
      parts.push(`WhatsApp: ${whatsappNumber.trim()}`);
    }
    if (birthday) {
      parts.push(`Birthday: ${C.formatDayMonth(birthday)}`);
    }
    if (selectedTags.length > 0) {
      parts.push(`Tags: ${selectedTags.join(', ')}`);
    }
    if (!parts.length) return;
    try {
      await activitiesService.post(
        '/activities',
        {
          activityType: 'NOTE',
          customerId: targetCustomerId,
          description: parts.join(' · '),
        },
        undefined,
        { accessToken },
      );
    } catch {
      // Customer record is already saved; don't block navigation on optional note metadata.
    }
  };

  const handleSave = async () => {
    if (!validate()) {
      notifyError('Please check the highlighted fields.', { title: 'Validation Error' });
      return;
    }

    const digits = phoneNumber.replace(/\D/g, '');
    const payload = {
      aadharCardImageUrl: aadharCardImageUris.length ? aadharCardImageUris : undefined,
      aadharCardNumber: aadharCardNumber.trim() || undefined,
      address: address.trim() || undefined,
      city: city.trim() || undefined,
      country: country.trim() || undefined,
      district: district.trim() || undefined,
      email: email.trim() || undefined,
      name: name.trim(),
      panCardImageUrl: panCardImageUris.length ? panCardImageUris : undefined,
      panCardNumber: panCardNumber.trim().toUpperCase() || undefined,
      phoneNumber: digits,
      pinCode: pinCode.trim() || undefined,
      preferredPaymentBank: preferredPaymentBank.trim() || undefined,
      preferredPaymentMethod: preferredPaymentMethod || undefined,
      role,
      state: stateName.trim() || undefined,
    };

    try {
      setSaving(true);
      if (isEdit && customerId) {
        await customersService.patch(`/customers/${customerId}`, payload, undefined, { accessToken });
        await saveMetaNoteIfAny(Number(customerId));
        notifySuccess('Customer updated');
        router.replace(`${routeBase}/CustomerProfile?id=${customerId}` as any);
      } else {
        const res = await customersService.post<any>('/customers/add', payload, undefined, { accessToken });
        const createdId = res.data?.data?.id ?? res.data?.customer?.id ?? res.data?.id;
        if (!createdId) {
          throw new Error('Customer ID missing in response');
        }
        await saveMetaNoteIfAny(Number(createdId));
        notifySuccess('Customer saved');
        if (typeof onCustomerAdded === 'function') {
          onCustomerAdded(String(createdId));
        }
        if (typeof onClose === 'function') {
          onClose();
        } else {
          router.replace(`${routeBase}/CustomerProfile?id=${createdId}` as any);
        }
      }
    } catch (error: any) {
      notifyError(error?.response?.data?.message || error, {
        fallbackMessage: isEdit ? 'Failed to update customer' : 'Failed to save customer',
        title: error?.response?.status === 409 ? 'Already Exists' : 'Error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!customerId) return;
    try {
      setDeleteModalVisible(false);
      setSaving(true);
      await customersService.delete(`/customers/${customerId}`, undefined, { accessToken });
      notifySuccess('Customer deleted');
      router.replace(routeBase as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to delete customer', title: 'Error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F3F2F8] dark:bg-gray-950">
        <ActivityIndicator size="small" color="#5B4BFF" />
        <Text className={`mt-3 text-[13px] ${C.muted}`}>Loading customer...</Text>
      </SafeAreaView>
    );
  }

  const inputBox = (fieldName: string, hasError?: boolean) =>
    `h-[54px] w-full flex-row items-center overflow-hidden rounded-[18px] bg-white px-4 dark:bg-gray-900 ${
      hasError
        ? 'border-[1.5px] border-[#D93025]'
        : focusedField === fieldName
          ? 'border-[1.5px] border-[#5B4BFF]'
          : 'border border-transparent'
    }`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        {/* Top Navigation Header */}
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable accessibilityLabel="Cancel" disabled={saving} onPress={handleClose} className="min-w-[60px] py-1">
            <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
          </Pressable>
          <Text className={`text-[18px] font-extrabold ${C.ink}`}>{isEdit ? 'Edit customer' : 'New customer'}</Text>
          <Pressable
            accessibilityLabel="Save"
            disabled={saving}
            onPress={() => void handleSave()}
            className="min-w-[60px] items-end py-1"
          >
            {saving ? (
              <ActivityIndicator size="small" color="#5B4BFF" />
            ) : (
              <Text className="text-[16px] font-bold text-[#5B4BFF]">Save</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 16, paddingTop: 10 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Mobile number */}
          <Text className={`mb-1.5 text-[13px] font-semibold ${C.muted}`}>Mobile number</Text>
          <View style={C.soft} className={inputBox('phoneNumber', Boolean(errors.phoneNumber))}>
            <TextInput
              value={phoneNumber}
              onChangeText={val => {
                setPhoneNumber(val.replace(/[^\d\s]/g, '').slice(0, 12));
                if (errors.phoneNumber) setErrors(prev => ({ ...prev, phoneNumber: undefined }));
              }}
              onFocus={() => setFocusedField('phoneNumber')}
              onBlur={() => setFocusedField('')}
              placeholder="98765 43210"
              placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
              keyboardType="phone-pad"
              style={{ minWidth: 0 }}
              className={`min-w-0 flex-1 text-[16px] font-medium ${C.ink}`}
            />
            <Feather name="phone" size={18} color="#5B4BFF" />
          </View>
          {!!errors.phoneNumber && <Text className="mt-1 text-[12px] text-[#D93025]">{errors.phoneNumber}</Text>}

          {/* Full name */}
          <Text className={`mb-1.5 mt-4 text-[13px] font-semibold ${C.muted}`}>Full name</Text>
          <View style={C.soft} className={inputBox('name', Boolean(errors.name))}>
            <TextInput
              value={name}
              onChangeText={val => {
                setName(val);
                if (errors.name) setErrors(prev => ({ ...prev, name: undefined }));
              }}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField('')}
              placeholder="Rahul Sharma"
              placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
              style={{ minWidth: 0 }}
              className={`min-w-0 flex-1 text-[16px] font-medium ${C.ink}`}
            />
          </View>
          {!!errors.name && <Text className="mt-1 text-[12px] text-[#D93025]">{errors.name}</Text>}

          {/* WhatsApp on same number toggle card */}
          <View
            style={C.soft}
            className="mt-4 flex-row items-center rounded-[22px] bg-white px-4 py-3.5 dark:bg-gray-900"
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/60">
              <Ionicons name="logo-whatsapp" size={19} color="#16A34A" />
            </View>
            <Text className={`ml-3 flex-1 pr-2 text-[15px] font-bold leading-5 ${C.ink}`}>WhatsApp on same number</Text>
            <AppSwitch
              accessibilityLabel="WhatsApp on same number"
              value={whatsappSame}
              onValueChange={setWhatsappSame}
            />
          </View>

          {!whatsappSame && (
            <View style={C.soft} className={`mt-3 ${inputBox('whatsappNumber')}`}>
              <TextInput
                value={whatsappNumber}
                onChangeText={val => setWhatsappNumber(val.replace(/[^\d\s]/g, '').slice(0, 12))}
                onFocus={() => setFocusedField('whatsappNumber')}
                onBlur={() => setFocusedField('')}
                placeholder="WhatsApp number"
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                keyboardType="phone-pad"
                style={{ minWidth: 0 }}
                className={`min-w-0 flex-1 text-[15px] ${C.ink}`}
              />
            </View>
          )}

          {/* City & Birthday 2-column row */}
          <View className="mt-4 flex-row gap-3">
            <View className="min-w-0 flex-1">
              <Text className={`mb-1.5 text-[13px] font-semibold ${C.muted}`}>City</Text>
              <View style={C.soft} className={inputBox('city')}>
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  onFocus={() => setFocusedField('city')}
                  onBlur={() => setFocusedField('')}
                  placeholder="Rajkot"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  style={{ minWidth: 0 }}
                  className={`min-w-0 flex-1 text-[15px] font-medium ${C.ink}`}
                />
              </View>
            </View>

            <View className="min-w-0 flex-1">
              <Text className={`mb-1.5 text-[13px] font-semibold ${C.muted}`}>Birthday</Text>
              <Pressable
                onPress={() => setShowBirthdayPicker(prev => !prev)}
                style={C.soft}
                className={`h-[54px] w-full flex-row items-center justify-between overflow-hidden rounded-[18px] bg-white px-4 dark:bg-gray-900 ${
                  showBirthdayPicker ? 'border-[1.5px] border-[#5B4BFF]' : 'border border-transparent'
                }`}
              >
                <Text
                  numberOfLines={1}
                  className={`min-w-0 flex-1 text-[15px] font-medium ${birthday ? C.ink : 'text-[#9CA3AF]'}`}
                >
                  {birthday ? C.formatDayMonth(birthday) : '12 Mar'}
                </Text>
                <Feather name="calendar" size={18} color="#5B4BFF" />
              </Pressable>
            </View>
          </View>

          {showBirthdayPicker && (
            <View style={C.soft} className="mt-3 rounded-[20px] bg-white p-3 dark:bg-gray-900">
              <CrossPlatformDatePicker
                value={birthday ?? new Date(2000, 2, 12)}
                onDismissWeb={() => setShowBirthdayPicker(false)}
                onChange={(_event, date) => {
                  if (Platform.OS !== 'ios') {
                    setShowBirthdayPicker(false);
                  }
                  if (date) setBirthday(date);
                }}
              />
            </View>
          )}

          {/* Tags (optional) */}
          <Text className={`mb-2.5 mt-5 text-[13px] font-semibold ${C.muted}`}>Tags (optional)</Text>
          <View className="flex-row flex-wrap gap-y-2.5">
            {availableTags.map(tag => {
              const active = selectedTags.includes(tag);
              return <C.CustomerFilterChip key={tag} active={active} label={tag} onPress={() => toggleTag(tag)} />;
            })}
            <Pressable
              accessibilityLabel="New tag"
              onPress={() => setShowNewTagInput(prev => !prev)}
              style={C.soft}
              className="mr-2.5 h-10 items-center justify-center rounded-full bg-white px-5 dark:bg-gray-900"
            >
              <Text className={`text-[14px] font-bold ${C.ink}`}>+ New tag</Text>
            </Pressable>
          </View>

          {showNewTagInput && (
            <View
              style={C.soft}
              className="mt-3 h-[48px] flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900"
            >
              <TextInput
                value={newTagText}
                onChangeText={setNewTagText}
                onSubmitEditing={handleAddCustomTag}
                placeholder="Type tag name..."
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                className={`flex-1 text-[14px] ${C.ink}`}
              />
              <Pressable onPress={handleAddCustomTag} className="rounded-full bg-[#5B4BFF] px-4 py-1.5">
                <Text className="text-[12px] font-bold text-white">Add</Text>
              </Pressable>
            </View>
          )}

          {/* Helper text from mockup */}
          <Text className={`mt-6 text-center text-[13px] ${C.muted}`}>
            Only mobile number is must. Rest you can add later.
          </Text>

          {/* Subtle collapsible section preserving existing address, email, payment & KYC uploads */}
          <Pressable
            onPress={() => setShowMoreDetails(prev => !prev)}
            className="mt-6 flex-row items-center justify-center py-2"
          >
            <Text className="text-[13px] font-bold text-[#5B4BFF]">
              {showMoreDetails ? 'Hide extra details' : 'More details (email, address, ID)'}
            </Text>
            <Feather
              name={showMoreDetails ? 'chevron-up' : 'chevron-down'}
              size={16}
              color="#5B4BFF"
              style={{ marginLeft: 4 }}
            />
          </Pressable>

          {showMoreDetails && (
            <View style={C.soft} className="mt-2 gap-3 rounded-[24px] bg-white p-4 dark:bg-gray-900">
              <View className="flex-row gap-2">
                {[CustomerRole.CUSTOMER, CustomerRole.DEALER].map(option => {
                  const active = role === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => setRole(option)}
                      className={`h-10 flex-1 items-center justify-center rounded-full ${
                        active ? 'bg-[#5B4BFF]' : 'bg-[#F3F2F8] dark:bg-gray-800'
                      }`}
                    >
                      <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>{option}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={email}
                onChangeText={val => {
                  setEmail(val);
                  if (errors.email) setErrors(prev => ({ ...prev, email: undefined }));
                }}
                placeholder="Email address"
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                keyboardType="email-address"
                autoCapitalize="none"
                className={`h-12 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              {!!errors.email && <Text className="text-[12px] text-[#D93025]">{errors.email}</Text>}

              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Street address"
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                className={`h-12 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />

              <View className="flex-row gap-2">
                <TextInput
                  value={district}
                  onChangeText={setDistrict}
                  placeholder="District"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  style={{ minWidth: 0 }}
                  className={`h-12 min-w-0 flex-1 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
                />
                <TextInput
                  value={stateName}
                  onChangeText={setStateName}
                  placeholder="State"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  style={{ minWidth: 0 }}
                  className={`h-12 min-w-0 flex-1 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
                />
              </View>

              <View className="flex-row gap-2">
                <TextInput
                  value={country}
                  onChangeText={setCountry}
                  placeholder="Country"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  style={{ minWidth: 0 }}
                  className={`h-12 min-w-0 flex-1 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
                />
                <TextInput
                  value={pinCode}
                  onChangeText={val => {
                    setPinCode(val.replace(/\D/g, '').slice(0, 6));
                    if (errors.pinCode) setErrors(prev => ({ ...prev, pinCode: undefined }));
                  }}
                  placeholder="Pin code"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  keyboardType="numeric"
                  style={{ minWidth: 0 }}
                  className={`h-12 min-w-0 flex-1 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
                />
              </View>
              {!!errors.pinCode && <Text className="text-[12px] text-[#D93025]">{errors.pinCode}</Text>}

              <View className="flex-row flex-wrap gap-2">
                {PAYMENT_METHODS.map(method => {
                  const active = preferredPaymentMethod === method;
                  return (
                    <Pressable
                      key={method}
                      onPress={() => setPreferredPaymentMethod(active ? undefined : method)}
                      className={`rounded-full px-3 py-1.5 ${
                        active ? 'bg-[#5B4BFF]' : 'bg-[#F3F2F8] dark:bg-gray-800'
                      }`}
                    >
                      <Text className={`text-[12px] font-bold ${active ? 'text-white' : C.muted}`}>
                        {method.replaceAll('_', ' ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {['CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'].includes(preferredPaymentMethod || '') && (
                <TextInput
                  value={preferredPaymentBank}
                  onChangeText={setPreferredPaymentBank}
                  placeholder="Preferred bank name"
                  placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                  className={`h-12 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
                />
              )}

              <TextInput
                value={aadharCardNumber}
                onChangeText={setAadharCardNumber}
                placeholder="Aadhar number"
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                className={`h-12 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              <Pressable
                disabled={uploadingKind === 'aadhar' || aadharCardImageUris.length >= 3}
                onPress={() => void pickIdentityImage('aadhar')}
                className="h-10 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60"
              >
                <Text className="text-[13px] font-bold text-[#5B4BFF]">
                  {uploadingKind === 'aadhar'
                    ? formatUploadProgress(uploadProgress)
                    : `Upload Aadhar (${aadharCardImageUris.length}/3)`}
                </Text>
              </Pressable>
              {aadharCardImageUris.length > 0 && (
                <View className="flex-row flex-wrap gap-2">
                  {aadharCardImageUris.map((uri, index) => (
                    <View key={`${uri}-${index}`} className="relative">
                      <Image source={{ uri }} className="h-16 w-16 rounded-xl" />
                      <Pressable
                        onPress={() => setAadharCardImageUris(prev => prev.filter((_, i) => i !== index))}
                        className="absolute -right-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full bg-[#D93025]"
                      >
                        <Feather name="x" size={12} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              <TextInput
                value={panCardNumber}
                onChangeText={setPanCardNumber}
                placeholder="PAN card number"
                placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
                autoCapitalize="characters"
                className={`h-12 rounded-2xl bg-[#F3F2F8] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              <Pressable
                disabled={uploadingKind === 'pan' || panCardImageUris.length >= 3}
                onPress={() => void pickIdentityImage('pan')}
                className="h-10 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60"
              >
                <Text className="text-[13px] font-bold text-[#5B4BFF]">
                  {uploadingKind === 'pan'
                    ? formatUploadProgress(uploadProgress)
                    : `Upload PAN (${panCardImageUris.length}/3)`}
                </Text>
              </Pressable>
              {panCardImageUris.length > 0 && (
                <View className="flex-row flex-wrap gap-2">
                  {panCardImageUris.map((uri, index) => (
                    <View key={`${uri}-${index}`} className="relative">
                      <Image source={{ uri }} className="h-16 w-16 rounded-xl" />
                      <Pressable
                        onPress={() => setPanCardImageUris(prev => prev.filter((_, i) => i !== index))}
                        className="absolute -right-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full bg-[#D93025]"
                      >
                        <Feather name="x" size={12} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {isEdit && (
            <Pressable
              onPress={() => setDeleteModalVisible(true)}
              className="mt-6 h-12 flex-row items-center justify-center rounded-full bg-[#FDECEC] dark:bg-rose-950/50"
            >
              <Feather name="trash-2" size={16} color="#D93025" />
              <Text className="ml-2 text-[14px] font-bold text-[#D93025]">Delete customer</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Confirm Customer Deletion"
        message="Are you sure you want to delete this customer? This action is irreversible."
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={() => void handleDelete()}
      />
    </SafeAreaView>
  );
}
