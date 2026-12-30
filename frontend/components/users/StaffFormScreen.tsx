import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import { formatDate, sanitize } from '@/lib/helper';
import usersService from '@/services/users.service';
import storesService from '@/services/stores.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { formatUploadProgress, uploadFilesToSupabaseStorage, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

type Props = { mode: 'add' | 'edit' };
type StaffRole = 'ADMIN' | 'EMPLOYEE' | 'STORE_MANAGER';

const ROLE_OPTIONS: { label: string; value: StaffRole }[] = [
  { label: 'Staff', value: 'EMPLOYEE' },
  { label: 'Manager', value: 'STORE_MANAGER' },
  { label: 'Owner', value: 'ADMIN' },
];

const asList = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(raw[k])) return raw[k];
  }
  if (raw.data && typeof raw.data === 'object') {
    if (Array.isArray(raw.data)) return raw.data;
    for (const k of [...keys, 'items']) {
      if (Array.isArray(raw.data[k])) return raw.data[k];
    }
  }
  return [];
};

export function StaffFormScreen({ mode }: Props) {
  const router = useRouter();
  const { id, storeId: routeStoreId } = useLocalSearchParams<{ id?: string; storeId?: string }>();
  const { accessToken, role: authRole, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const isStoreManager = authRole === 'STORE_MANAGER';

  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>('name');
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [kycOpen, setKycOpen] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const [stores, setStores] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('EMPLOYEE');
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    isStoreManager && authStoreId ? String(authStoreId) : routeStoreId ? String(routeStoreId) : '',
  );
  const [isActive, setIsActive] = useState(true);

  // Optional KYC & address fields preserved cleanly
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [aadharNumber, setAadharNumber] = useState('');
  const [panCardNumber, setPanCardNumber] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [panCardImage, setPanCardImage] = useState('');
  const [aadharImage, setAadharImage] = useState<string[]>([]);
  const [uploadingField, setUploadingField] = useState<'aadhar' | 'pan' | 'profile' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      if (mode === 'edit') setLoading(true);
      const [storesRes, userRes] = await Promise.allSettled([
        isStoreManager && authStoreId
          ? storesService.getById<any>(authStoreId, undefined, { accessToken })
          : storesService.list<any>({ limit: 100, page: 1 }, { accessToken }),
        mode === 'edit' && id ? usersService.getById<any>(id, undefined, { accessToken }) : Promise.resolve(null),
      ]);

      if (storesRes.status === 'fulfilled') {
        if (isStoreManager && authStoreId) {
          const st = storesRes.value.data?.data ?? storesRes.value.data;
          setStores(st ? [st] : []);
          if (st?.id) setSelectedStoreId(prev => prev || String(st.id));
        } else {
          const list = asList(storesRes.value.data, ['stores', 'items']);
          setStores(list);
          if (mode === 'add' && list[0]?.id) {
            setSelectedStoreId(prev => prev || String(list[0].id));
          }
        }
      }

      if (mode === 'edit' && userRes.status === 'fulfilled' && userRes.value) {
        const u = userRes.value.data?.user ?? userRes.value.data?.data ?? userRes.value.data;
        if (u) {
          setName(String(u.name || ''));
          setPhoneNumber(String(u.phoneNumber || ''));
          setEmail(String(u.email || ''));
          setStaffRole((u.role as StaffRole) || 'EMPLOYEE');
          setSelectedStoreId(u.storeId ? String(u.storeId) : '');
          setIsActive(u.isActive !== false);
          setAddress(String(u.address || ''));
          setCity(String(u.city || ''));
          setStateName(String(u.state || ''));
          setPinCode(String(u.pinCode || ''));
          setDateOfBirth(u.dateOfBirth ? String(u.dateOfBirth).slice(0, 10) : '');
          setAadharNumber(String(u.aadharNumber || ''));
          setPanCardNumber(String(u.panCardNumber || ''));
          setProfilePicture(String(u.profilePicture || ''));
          setPanCardImage(String(u.panCardImage || ''));
          setAadharImage(Array.isArray(u.aadharImage) ? u.aadharImage : []);
        }
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to load staff form.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, authStoreId, id, isStoreManager, mode]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      void load();
    });
  }, [load]);

  const uploadPickedImage = async (field: 'aadhar' | 'pan' | 'profile', fromCamera = false) => {
    try {
      setUploadingField(field);
      setUploadProgress(0);
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        notifyError(fromCamera ? 'Camera permission is needed.' : 'Photo library permission is needed.');
        return;
      }
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: field === 'aadhar',
            mediaTypes: 'images',
            quality: 0.85,
          });
      if (result.canceled || !result.assets.length) return;

      if (field === 'aadhar') {
        const urls = await uploadFilesToSupabaseStorage(
          result.assets.slice(0, 2).map(a => ({
            fileName: a.fileName,
            fileSize: a.fileSize,
            localUri: a.uri,
            mimeType: a.mimeType || 'image/jpeg',
          })),
          {
            accessToken,
            bucket: 'user-identity-documents',
            fileNamePrefix: 'aadhar',
            folder: 'users/aadhar',
            onProgress: ({ progress }) => setUploadProgress(progress),
          },
        );
        setAadharImage(urls);
        notifySuccess('Aadhar image(s) uploaded');
      } else if (field === 'pan') {
        const a = result.assets[0];
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'user-identity-documents',
          fileName: a.fileName,
          fileNamePrefix: 'pan',
          fileSize: a.fileSize,
          folder: 'users/pan',
          localUri: a.uri,
          mimeType: a.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setPanCardImage(uploaded.publicUrl);
        notifySuccess('PAN image uploaded');
      } else {
        const a = result.assets[0];
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'user-profile-media',
          fileName: a.fileName,
          fileNamePrefix: 'profile',
          fileSize: a.fileSize,
          folder: 'users/profile-pictures',
          localUri: a.uri,
          mimeType: a.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setProfilePicture(uploaded.publicUrl);
        notifySuccess('Profile picture uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Upload failed' });
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  };

  const handleSave = async () => {
    if (!accessToken) return;
    if (!name.trim() || !email.trim() || !phoneNumber.trim()) {
      notifyError('Full name, 10-digit mobile, and email are required.', { title: 'Missing fields' });
      return;
    }
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      notifyError('Phone number must be 10 digits.', { title: 'Invalid mobile' });
      return;
    }

    try {
      setSaving(true);
      const rawPayload = {
        aadharImage: aadharImage.length ? aadharImage.slice(0, 2) : undefined,
        aadharNumber: aadharNumber.replace(/\s+/g, '') || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        dateOfBirth: dateOfBirth.trim() ? formatDate(dateOfBirth.trim()) : undefined,
        email: email.trim(),
        name: name.trim(),
        panCardImage: panCardImage.trim() || undefined,
        panCardNumber: panCardNumber.trim().toUpperCase() || undefined,
        phoneNumber: cleanPhone,
        pinCode: pinCode.trim() || undefined,
        profilePicture: profilePicture.trim() || undefined,
        role: isStoreManager ? (mode === 'add' ? 'EMPLOYEE' : undefined) : staffRole,
        state: stateName.trim() || undefined,
        storeId: isStoreManager
          ? mode === 'add' && authStoreId
            ? Number(authStoreId)
            : undefined
          : selectedStoreId
            ? Number(selectedStoreId)
            : mode === 'edit'
              ? null
              : undefined,
      };
      const payload = sanitize(rawPayload);

      if (mode === 'add') {
        await usersService.add(payload, undefined, { accessToken });
        notifySuccess('Staff member added');
        router.replace('/(tabs)/users');
      } else if (id) {
        await usersService.updateById(id, payload, { accessToken });
        notifySuccess('Staff profile updated');
        router.back();
      }
    } catch (error: any) {
      const apiErrors = error?.response?.data?.errors;
      const msg =
        Array.isArray(apiErrors) && apiErrors.length > 0
          ? apiErrors.map((e: any) => (e.path ? `${e.path}: ${e.message}` : e.message)).join(', ')
          : error?.response?.data?.message || 'Failed to save staff member.';
      notifyError(msg, { title: 'Error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!id || !accessToken) return;
    try {
      setSaving(true);
      if (isActive) {
        await usersService.remove(id, { accessToken });
        notifySuccess('Staff member removed');
        router.replace('/(tabs)/users');
      } else {
        await usersService.reactivate(id, { accessToken });
        notifySuccess('Staff member restored');
        setIsActive(true);
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update staff status.' });
    } finally {
      setConfirmDeactivate(false);
      setSaving(false);
    }
  };

  const selectedStoreName = stores.find(s => String(s.id) === selectedStoreId)?.name || 'Choose store';
  const inputBox = (key: string) =>
    `h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900 border-2 ${
      focusedField === key ? 'border-[#5B4BFF]' : 'border-transparent'
    }`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${M.ink}`}>{mode === 'add' ? 'Add staff' : 'Edit staff'}</Text>
        <Pressable disabled={saving || loading} onPress={() => void handleSave()} hitSlop={10}>
          <Text className={`text-[16px] font-extrabold ${saving || loading ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 44, paddingTop: 6 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Full name</Text>
          <View style={M.soft} className={`mb-4 ${inputBox('name')}`}>
            <TextInput
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
              placeholder="Dev Parmar"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Mobile</Text>
          <View style={M.soft} className={`mb-4 ${inputBox('phone')}`}>
            <TextInput
              value={phoneNumber}
              onChangeText={v => setPhoneNumber(v.replace(/\D/g, '').slice(0, 10))}
              onFocus={() => setFocusedField('phone')}
              onBlur={() => setFocusedField(null)}
              keyboardType="phone-pad"
              placeholder="98250 11223"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Email</Text>
          <View style={M.soft} className={`mb-4 ${inputBox('email')}`}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="dev@talktime.in"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Role</Text>
          <View className="mb-4 flex-row justify-between">
            {ROLE_OPTIONS.map(opt => {
              const locked = isStoreManager && opt.value !== 'EMPLOYEE';
              const active = staffRole === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    if (locked) {
                      notifyInfo('Owner only', 'Managers can assign Staff role.');
                      return;
                    }
                    setStaffRole(opt.value);
                  }}
                  style={active ? undefined : M.soft}
                  className={`h-14 w-[31.5%] items-center justify-center rounded-[18px] bg-white dark:bg-gray-900 ${
                    active ? 'border-2 border-[#5B4BFF]' : ''
                  } ${locked ? 'opacity-45' : ''}`}
                >
                  <Text className={`text-[14px] font-bold ${M.ink}`}>{opt.label}</Text>
                  {active && (
                    <View className="absolute -right-1.5 -top-1.5 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                      <Feather name="check" size={12} color="#FFFFFF" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Store</Text>
          <Pressable
            onPress={() => {
              if (isStoreManager) return;
              setStorePickerOpen(true);
            }}
            style={M.soft}
            className="mb-5 h-14 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
          >
            <Text className={`text-[15px] font-semibold ${selectedStoreId ? M.ink : 'text-[#9A96AE]'}`}>
              {selectedStoreName}
            </Text>
            {!isStoreManager && <Feather name="chevron-down" size={18} color="#5B4BFF" />}
          </Pressable>

          {mode === 'add' && (
            <View style={M.soft} className="mb-5 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                <Feather name="mail" size={18} color="#5B4BFF" />
              </View>
              <Text className={`flex-1 text-[13px] font-medium ${M.muted}`}>
                We will send a login link to their email.
              </Text>
            </View>
          )}

          {/* Optional KYC & Address accordion */}
          <View style={M.soft} className="mb-5 overflow-hidden rounded-[22px] bg-white dark:bg-gray-900">
            <Pressable
              onPress={() => setKycOpen(o => !o)}
              className="flex-row items-center justify-between px-4 py-3.5"
            >
              <View>
                <Text className={`text-[14px] font-extrabold ${M.ink}`}>KYC, photo & address</Text>
                <Text className={`text-[12px] ${M.muted}`}>Optional profile photo, Aadhar, PAN & address</Text>
              </View>
              <Feather name={kycOpen ? 'chevron-up' : 'chevron-down'} size={18} color="#5B4BFF" />
            </Pressable>

            {kycOpen && (
              <View className="border-t border-gray-100 px-4 pb-4 pt-3 dark:border-gray-800">
                <Text className={`mb-1.5 text-[12px] font-bold ${M.muted}`}>Profile photo</Text>
                <View className="mb-3 flex-row items-center">
                  <Pressable
                    onPress={() => void uploadPickedImage('profile', false)}
                    className="mr-2 rounded-full bg-[#EEECFF] px-3.5 py-2"
                  >
                    <Text className="text-[12px] font-bold text-[#5B4BFF]">
                      {uploadingField === 'profile' ? formatUploadProgress(uploadProgress) : 'Upload photo'}
                    </Text>
                  </Pressable>
                  {profilePicture.startsWith('http') && (
                    <Image source={{ uri: profilePicture }} className="h-9 w-9 rounded-full" />
                  )}
                </View>

                <Text className={`mb-1.5 text-[12px] font-bold ${M.muted}`}>Aadhar number</Text>
                <TextInput
                  value={aadharNumber}
                  onChangeText={setAadharNumber}
                  keyboardType="numeric"
                  placeholder="12-digit Aadhar"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`mb-3 h-11 rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                />
                <View className="mb-3 flex-row items-center justify-between">
                  <Pressable
                    onPress={() => void uploadPickedImage('aadhar', false)}
                    className="rounded-full bg-[#EEECFF] px-3.5 py-2"
                  >
                    <Text className="text-[12px] font-bold text-[#5B4BFF]">
                      {uploadingField === 'aadhar' ? formatUploadProgress(uploadProgress) : 'Upload Aadhar'}
                    </Text>
                  </Pressable>
                  <Text className={`text-[12px] ${M.muted}`}>{aadharImage.length} file(s)</Text>
                </View>

                <Text className={`mb-1.5 text-[12px] font-bold ${M.muted}`}>PAN number</Text>
                <TextInput
                  value={panCardNumber}
                  onChangeText={setPanCardNumber}
                  autoCapitalize="characters"
                  placeholder="ABCDE1234F"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`mb-3 h-11 rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                />
                <View className="mb-3 flex-row items-center justify-between">
                  <Pressable
                    onPress={() => void uploadPickedImage('pan', false)}
                    className="rounded-full bg-[#EEECFF] px-3.5 py-2"
                  >
                    <Text className="text-[12px] font-bold text-[#5B4BFF]">
                      {uploadingField === 'pan' ? formatUploadProgress(uploadProgress) : 'Upload PAN'}
                    </Text>
                  </Pressable>
                  <Text className={`text-[12px] ${M.muted}`}>{panCardImage ? 'Uploaded' : 'None'}</Text>
                </View>

                <Text className={`mb-1.5 text-[12px] font-bold ${M.muted}`}>Date of birth (YYYY-MM-DD)</Text>
                <TextInput
                  value={dateOfBirth}
                  onChangeText={setDateOfBirth}
                  placeholder="1999-05-14"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`mb-3 h-11 rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                />

                <Text className={`mb-1.5 text-[12px] font-bold ${M.muted}`}>Address</Text>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Street address"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`mb-3 h-11 rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                />

                <View className="flex-row justify-between">
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    placeholder="City"
                    placeholderTextColor="#9A96AE"
                    style={{ minWidth: 0 }}
                    className={`h-11 w-[48%] rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                  />
                  <TextInput
                    value={pinCode}
                    onChangeText={v => setPinCode(v.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="numeric"
                    placeholder="Pin code"
                    placeholderTextColor="#9A96AE"
                    style={{ minWidth: 0 }}
                    className={`h-11 w-[48%] rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                  />
                </View>

                <TextInput
                  value={stateName}
                  onChangeText={setStateName}
                  placeholder="State"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`mt-3 h-11 rounded-xl bg-[#F6F5FA] px-3 text-[14px] dark:bg-gray-800 ${M.ink}`}
                />
              </View>
            )}
          </View>

          {mode === 'edit' && (
            <View style={M.soft} className="rounded-[22px] bg-white p-4 dark:bg-gray-900">
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>Account status</Text>
              <Text className={`mt-1 text-[12px] ${M.muted}`}>
                {isActive
                  ? 'Removing disables login access while keeping past sales records.'
                  : 'This account is removed.'}
              </Text>
              {isActive ? (
                <Pressable
                  onPress={() => setConfirmDeactivate(true)}
                  className="mt-3 h-11 items-center justify-center rounded-full bg-[#FDECEC] dark:bg-red-950/40"
                >
                  <Text className="text-[14px] font-bold text-[#D93025]">Remove staff member</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void handleToggleActive()}
                  className="mt-3 h-11 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/40"
                >
                  <Text className="text-[14px] font-bold text-[#15803D]">Restore staff member</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Store Picker Modal */}
      <Modal
        visible={storePickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStorePickerOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[70%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${M.ink}`}>Select store</Text>
              <Pressable onPress={() => setStorePickerOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {stores.map(st => {
                const picked = String(st.id) === selectedStoreId;
                return (
                  <Pressable
                    key={st.id}
                    onPress={() => {
                      setSelectedStoreId(String(st.id));
                      setStorePickerOpen(false);
                    }}
                    className={`mb-2 flex-row items-center justify-between rounded-2xl px-4 py-3 ${
                      picked ? 'bg-[#EEECFF] dark:bg-violet-950/50' : 'bg-[#F6F5FA] dark:bg-gray-800'
                    }`}
                  >
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                        {st.name}
                      </Text>
                      {!!st.city && (
                        <Text numberOfLines={1} className={`text-[12px] ${M.muted}`}>
                          {[st.address, st.city].filter(Boolean).join(', ')}
                        </Text>
                      )}
                    </View>
                    {picked && <Feather name="check" size={18} color="#5B4BFF" />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Deactivate Confirmation */}
      <Modal
        visible={confirmDeactivate}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeactivate(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-[26px] bg-white p-5 dark:bg-gray-900">
            <Text className={`text-[18px] font-extrabold ${M.ink}`}>Remove staff member?</Text>
            <Text className={`mt-1.5 text-[13px] ${M.muted}`}>
              {name || 'This user'} will lose access until restored.
            </Text>
            <View className="mt-5 flex-row justify-between">
              <Pressable
                onPress={() => setConfirmDeactivate(false)}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800"
              >
                <Text className={`text-[14px] font-bold ${M.ink}`}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleToggleActive()}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#D93025]"
              >
                <Text className="text-[14px] font-bold text-white">Remove</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
