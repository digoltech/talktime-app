import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import storesService from '@/services/stores.service';
import { addStoreSchema } from '@/validation/StoreValidation';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';

type Props = { mode: 'add' | 'edit' };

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

export function StoreFormScreen({ mode }: Props) {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const effectiveStoreId = mode === 'edit' ? (role === 'STORE_MANAGER' && authStoreId ? String(authStoreId) : id) : '';
  const isAdmin = role === 'ADMIN';

  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>('name');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [stateName, setStateName] = useState('');
  const [googleMapsLink, setGoogleMapsLink] = useState('');
  const [whatsappLink, setWhatsappLink] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [staffOptions, setStaffOptions] = useState<any[]>([]);
  const [managerId, setManagerId] = useState<number | null>(null);
  const [initialManagerId, setInitialManagerId] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    try {
      if (mode === 'edit' && !effectiveStoreId) {
        setLoading(false);
        return;
      }
      if (mode === 'edit') setLoading(true);
      const [storeRes, usersRes] = await Promise.allSettled([
        mode === 'edit' && effectiveStoreId
          ? storesService.getById<any>(effectiveStoreId, undefined, { accessToken })
          : Promise.resolve(null),
        isAdmin ? usersService.list<any>({ limit: 100, page: 1 }, { accessToken }) : Promise.resolve(null),
      ]);

      if (usersRes.status === 'fulfilled' && usersRes.value) {
        setStaffOptions(asList(usersRes.value.data, ['users', 'items']));
      }

      if (mode === 'edit' && storeRes.status === 'fulfilled' && storeRes.value) {
        const s = storeRes.value.data?.data ?? storeRes.value.data;
        if (s) {
          setName(String(s.name || ''));
          setAddress(String(s.address || ''));
          setCity(String(s.city || ''));
          setPinCode(String(s.pinCode || ''));
          setStateName(String(s.state || ''));
          setGoogleMapsLink(String(s.googleMapsLink || ''));
          setWhatsappLink(String(s.whatsappLink || ''));
          setIsActive(s.isActive !== false);
          const mgr = Array.isArray(s.users) ? s.users.find((u: any) => u.role === 'STORE_MANAGER') : null;
          if (mgr?.id) {
            setManagerId(Number(mgr.id));
            setInitialManagerId(Number(mgr.id));
          }
        }
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to load store details.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, effectiveStoreId, isAdmin, mode]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      void loadData();
    });
  }, [loadData]);

  const selectedManager = staffOptions.find(u => Number(u.id) === managerId);

  const handleSave = async () => {
    if (!accessToken) return;
    const cleaned = {
      address: address.trim() || undefined,
      city: city.trim() || undefined,
      googleMapsLink: googleMapsLink.trim() || undefined,
      name: name.trim(),
      pinCode: pinCode.trim() || undefined,
      state: stateName.trim() || undefined,
      whatsappLink: whatsappLink.trim() || undefined,
    };

    try {
      addStoreSchema.parse(cleaned);
    } catch (err: any) {
      const firstErr = err?.errors?.[0]?.message || 'Please check the store details.';
      notifyError(firstErr, { title: 'Validation error' });
      return;
    }

    try {
      setSaving(true);
      let savedStoreId = effectiveStoreId ? Number(effectiveStoreId) : null;
      if (mode === 'add') {
        const res = await storesService.add<any>(cleaned, undefined, { accessToken });
        savedStoreId = Number(res.data?.data?.id ?? 0) || null;
      } else if (effectiveStoreId) {
        await storesService.updateById(effectiveStoreId, cleaned, { accessToken });
      }

      if (isAdmin && savedStoreId && managerId && managerId !== initialManagerId) {
        await usersService.updateById(managerId, { role: 'STORE_MANAGER', storeId: savedStoreId }, { accessToken });
      }

      notifySuccess(mode === 'add' ? 'Store created' : 'Store updated');
      if (mode === 'add') {
        router.replace('/(tabs)/stores');
      } else {
        router.back();
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: mode === 'add' ? 'Failed to create store.' : 'Failed to update store.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!effectiveStoreId || !accessToken || !isAdmin) return;
    try {
      setSaving(true);
      if (isActive) {
        await storesService.remove(effectiveStoreId, { accessToken });
        notifySuccess('Store closed');
        router.replace('/(tabs)/stores');
      } else {
        await storesService.reactivate(effectiveStoreId, { accessToken });
        notifySuccess('Store reopened');
        setIsActive(true);
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update store status.' });
    } finally {
      setConfirmDeactivate(false);
      setSaving(false);
    }
  };

  const inputBox = (fieldKey: string) =>
    `rounded-[18px] bg-white px-4 dark:bg-gray-900 border-2 ${
      focusedField === fieldKey ? 'border-[#5B4BFF]' : 'border-transparent'
    }`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${M.ink}`}>{mode === 'add' ? 'New store' : 'Edit store'}</Text>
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
          contentContainerStyle={{ padding: 20, paddingBottom: 44, paddingTop: 8 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Store name</Text>
          <View style={M.soft} className={`mb-4 h-14 justify-center ${inputBox('name')}`}>
            <TextInput
              value={name}
              onChangeText={setName}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
              placeholder="e.g. Branch 4"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Address</Text>
          <View style={M.soft} className={`mb-4 py-3 ${inputBox('address')}`}>
            <TextInput
              multiline
              value={address}
              onChangeText={setAddress}
              onFocus={() => setFocusedField('address')}
              onBlur={() => setFocusedField(null)}
              placeholder="Station Road, Gondal"
              placeholderTextColor="#9A96AE"
              textAlignVertical="top"
              style={{ minHeight: 72, minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <View className="mb-4 flex-row justify-between">
            <View className="w-[48%]">
              <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>City</Text>
              <View style={M.soft} className={`h-14 justify-center ${inputBox('city')}`}>
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  onFocus={() => setFocusedField('city')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Gondal"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`text-[15px] font-semibold ${M.ink}`}
                />
              </View>
            </View>
            <View className="w-[48%]">
              <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Pin code</Text>
              <View style={M.soft} className={`h-14 justify-center ${inputBox('pinCode')}`}>
                <TextInput
                  value={pinCode}
                  onChangeText={v => setPinCode(v.replace(/\D/g, '').slice(0, 6))}
                  onFocus={() => setFocusedField('pinCode')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="numeric"
                  placeholder="360311"
                  placeholderTextColor="#9A96AE"
                  style={{ minWidth: 0 }}
                  className={`text-[15px] font-semibold ${M.ink}`}
                />
              </View>
            </View>
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>State (optional)</Text>
          <View style={M.soft} className={`mb-4 h-14 justify-center ${inputBox('state')}`}>
            <TextInput
              value={stateName}
              onChangeText={setStateName}
              onFocus={() => setFocusedField('state')}
              onBlur={() => setFocusedField(null)}
              placeholder="Gujarat"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          {isAdmin && (
            <>
              <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Manager</Text>
              <Pressable
                onPress={() => {
                  if (!staffOptions.length) {
                    notifyInfo('No active staff available to assign yet.');
                    return;
                  }
                  setPickerOpen(true);
                }}
                style={M.soft}
                className="mb-4 h-14 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
              >
                <Text className={`text-[15px] font-semibold ${selectedManager ? M.ink : 'text-[#9A96AE]'}`}>
                  {selectedManager ? selectedManager.name : 'Choose staff'}
                </Text>
                <Feather name="chevron-down" size={18} color="#5B4BFF" />
              </Pressable>
            </>
          )}

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Google Maps link (optional)</Text>
          <View style={M.soft} className={`mb-4 h-14 justify-center ${inputBox('maps')}`}>
            <TextInput
              value={googleMapsLink}
              onChangeText={setGoogleMapsLink}
              onFocus={() => setFocusedField('maps')}
              onBlur={() => setFocusedField(null)}
              autoCapitalize="none"
              placeholder="https://maps.google.com/..."
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>WhatsApp link (optional)</Text>
          <View style={M.soft} className={`mb-6 h-14 justify-center ${inputBox('wa')}`}>
            <TextInput
              value={whatsappLink}
              onChangeText={setWhatsappLink}
              onFocus={() => setFocusedField('wa')}
              onBlur={() => setFocusedField(null)}
              autoCapitalize="none"
              placeholder="https://wa.me/..."
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          {mode === 'edit' && isAdmin && (
            <View style={M.soft} className="rounded-[24px] bg-white p-4 dark:bg-gray-900">
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>Store status</Text>
              <Text className={`mt-1 text-[12px] ${M.muted}`}>
                {isActive
                  ? 'Closing this branch hides it from active stores and stops new store assignments.'
                  : 'This store is currently closed.'}
              </Text>
              {isActive ? (
                <Pressable
                  onPress={() => setConfirmDeactivate(true)}
                  className="mt-3 h-11 items-center justify-center rounded-full bg-[#FDECEC] dark:bg-red-950/40"
                >
                  <Text className="text-[14px] font-bold text-[#D93025]">Close store</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void handleToggleActive()}
                  className="mt-3 h-11 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/40"
                >
                  <Text className="text-[14px] font-bold text-[#15803D]">Reopen store</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Manager Picker Modal */}
      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[70%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${M.ink}`}>Select manager</Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {staffOptions.map(u => {
                const picked = Number(u.id) === managerId;
                return (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      setManagerId(Number(u.id));
                      setPickerOpen(false);
                    }}
                    className={`mb-2 flex-row items-center justify-between rounded-2xl px-4 py-3 ${
                      picked ? 'bg-[#EEECFF] dark:bg-violet-950/50' : 'bg-[#F6F5FA] dark:bg-gray-800'
                    }`}
                  >
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                        {u.name}
                      </Text>
                      <Text numberOfLines={1} className={`text-[12px] ${M.muted}`}>
                        {String(u.role || 'EMPLOYEE').replace('_', ' ')}
                        {u.store?.name ? ` · ${u.store.name}` : ''}
                      </Text>
                    </View>
                    {picked && <Feather name="check" size={18} color="#5B4BFF" />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Deactivate confirmation modal */}
      <Modal
        visible={confirmDeactivate}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDeactivate(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-[26px] bg-white p-5 dark:bg-gray-900">
            <Text className={`text-[18px] font-extrabold ${M.ink}`}>Close store?</Text>
            <Text className={`mt-1.5 text-[13px] ${M.muted}`}>
              This moves {name || 'this store'} to Closed stores. You can reopen it later.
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
                <Text className="text-[14px] font-bold text-white">Close store</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
