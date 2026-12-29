import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/context/AuthContext';
import * as OP from '@/components/oldPhone/oldPhoneKit';
import oldPhoneService from '@/services/oldPhone.service';
import { StoreSelector } from '@/components/common/StoreSelector';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { formatUploadProgress, uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';

const DEFAULT_BRANDS = ['Apple', 'Samsung', 'Xiaomi', 'Vivo', 'Oppo', 'OnePlus', 'Realme', 'Nothing', 'Other'];
const STORAGES = ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB'];
const RAMS = ['4 GB', '6 GB', '8 GB', '12 GB', '16 GB'];
const CONDITIONS = [
  { icon: 'star' as const, label: 'Like new', value: 'Like new' },
  { icon: 'check' as const, label: 'Good', value: 'Good' },
  { icon: 'info' as const, label: 'Okay', value: 'Okay' },
  { icon: 'alert-triangle' as const, label: 'Broken', value: 'Broken' },
];
const PHOTO_SLOTS = ['Front', 'Back', 'Left', 'Right', 'Top', 'Bottom'] as const;

export default function AddOldPhone() {
  const router = useRouter();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [step, setStep] = useState<1 | 2>(1);
  const [storeId, setStoreId] = useState(authStoreId ? String(authStoreId) : '');
  const [imei, setImei] = useState('');
  const [imeiStatus, setImeiStatus] = useState<'checking' | 'duplicate' | 'fresh' | 'idle'>('idle');
  const [brand, setBrand] = useState('Apple');
  const [model, setModel] = useState('');
  const [storage, setStorage] = useState('128 GB');
  const [ram, setRam] = useState('8 GB');
  const [color, setColor] = useState('');
  const [condition, setCondition] = useState('Good');
  const [notes, setNotes] = useState('');

  const [dbModels, setDbModels] = useState<{ brand: string; model: string }[]>([]);
  const [slotPhotos, setSlotPhotos] = useState<Record<string, string>>({});
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [cashifyPrice, setCashifyPrice] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [uploadingShot, setUploadingShot] = useState(false);

  const [pickerModal, setPickerModal] = useState<'brand' | 'model' | 'ram' | 'storage' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.all([
      oldPhoneService.get<any>('/newPhones', { params: { limit: 100, page: 1 } }, { accessToken }).catch(() => null),
      oldPhoneService.list<any>({ limit: 100, page: 1 }, { accessToken }).catch(() => null),
    ]).then(([newRes, oldRes]) => {
      if (!active) return;
      const newList: any[] = newRes?.data?.newPhones ?? newRes?.data?.data ?? [];
      const oldList: any[] = oldRes?.data?.oldPhones ?? oldRes?.data?.data ?? [];
      const seen = new Set<string>();
      const collected: { brand: string; model: string }[] = [];
      for (const item of [...newList, ...oldList]) {
        const b = String(item?.brand || '').trim();
        const m = String(item?.model || '').trim();
        if (!b || !m) continue;
        const key = `${b.toLowerCase()}::${m.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          collected.push({ brand: b, model: m });
        }
      }
      setDbModels(collected);
      if (collected.length > 0 && !collected.some(x => x.brand.toLowerCase() === 'apple')) {
        setBrand(collected[0].brand);
      }
    });
    return () => {
      active = false;
    };
  }, [accessToken]);

  useEffect(() => {
    const clean = imei.replace(/\s+/g, '');
    if (clean.length < 8 || !accessToken) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setImeiStatus('checking');
      oldPhoneService
        .list<any>({ limit: 5, page: 1, search: clean }, { accessToken })
        .then(res => {
          if (!active) return;
          const rows = res.data?.oldPhones ?? res.data?.data ?? [];
          const exists =
            Array.isArray(rows) && rows.some((r: any) => String(r.imei || '').replace(/\s+/g, '') === clean);
          setImeiStatus(exists ? 'duplicate' : 'fresh');
        })
        .catch(() => {
          if (active) setImeiStatus('idle');
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, imei]);

  const handleSlotUpload = async (slot: string) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        return notifyError('Media library access is required to upload photos.', { title: 'Permission needed' });
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.85,
      });
      if (res.canceled || !res.assets.length) return;
      const asset = res.assets[0];
      const detectedMime = asset.mimeType || asset.uri.match(/^data:([^;]+);/i)?.[1] || 'image/jpeg';
      setUploadingSlot(slot);
      setUploadProgress(0);
      const [url] = await uploadFilesToSupabaseStorage(
        [
          {
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: detectedMime,
          },
        ],
        {
          accessToken,
          bucket: 'old-phone-media',
          fileNamePrefix: `old-phone-${slot.toLowerCase()}`,
          folder: 'old-phones/photos',
          onProgress: ({ progress }) => setUploadProgress(progress),
        },
      );
      if (url) {
        setSlotPhotos(prev => ({ ...prev, [slot]: url }));
        notifySuccess(`${slot} photo uploaded`);
      }
    } catch (error) {
      notifyError(error, { title: 'Upload failed' });
    } finally {
      setUploadingSlot(null);
      setUploadProgress(null);
    }
  };

  const handleAddScreenshot = async () => {
    if (screenshots.length >= 4) {
      return notifyInfo('Maximum 4 screenshots allowed.');
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        return notifyError('Media library access is required.', { title: 'Permission needed' });
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.85,
      });
      if (res.canceled || !res.assets.length) return;
      const asset = res.assets[0];
      const detectedMime = asset.mimeType || asset.uri.match(/^data:([^;]+);/i)?.[1] || 'image/jpeg';
      setUploadingShot(true);
      const [url] = await uploadFilesToSupabaseStorage(
        [
          {
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: detectedMime,
          },
        ],
        {
          accessToken,
          bucket: 'old-phone-documents',
          fileNamePrefix: 'cashify-check',
          folder: 'old-phones/documents',
        },
      );
      if (url) {
        setScreenshots(prev => [...prev, url]);
        notifySuccess('Screenshot added');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload screenshot' });
    } finally {
      setUploadingShot(false);
    }
  };

  const goNext = () => {
    if (!brand.trim() || !model.trim()) {
      return notifyError('Enter brand and model name.', { title: 'Missing Details' });
    }
    if (role === 'ADMIN' && !storeId) {
      return notifyError('Please select a store.', { title: 'Missing Store' });
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    const shopId = Number(role === 'ADMIN' ? storeId : authStoreId);
    if (!shopId) {
      return notifyError('Store ID is missing.', { title: 'Missing Store' });
    }
    const photos = PHOTO_SLOTS.map(s => slotPhotos[s]).filter(Boolean);
    const cleanImei = imei.replace(/\s+/g, '');
    const conditionText = notes.trim() ? `${condition} · ${notes.trim()}` : condition;

    try {
      setSubmitting(true);
      const res = await oldPhoneService.add(
        {
          brand: brand.trim(),
          cashifyPrice: cashifyPrice ? Number(cashifyPrice) : undefined,
          color: color.trim() || undefined,
          condition: conditionText,
          imei: cleanImei || undefined,
          model: model.trim(),
          photos,
          purchaseReceipt: screenshots[0] || undefined,
          ram: ram.replace(/\s+/g, ''),
          storage: storage.replace(/\s+/g, ''),
          storeId: shopId,
        } as any,
        undefined,
        { accessToken },
      );
      const createdId = res.data?.oldPhone?.id ?? res.data?.data?.id;
      notifySuccess('Sent to manager', 'Old phone submitted for pricing');
      if (createdId) {
        router.replace(`/(tabs)/oldPhone/OldPhoneProfile?id=${createdId}`);
      } else {
        router.replace('/(tabs)/oldPhone');
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to submit old phone.', title: 'Error' });
    } finally {
      setSubmitting(false);
    }
  };

  const doneCount = Object.keys(slotPhotos).length;
  const availableBrands = dbModels.length > 0 ? [...new Set(dbModels.map(x => x.brand))] : DEFAULT_BRANDS;
  const availableModels = dbModels.filter(x => x.brand.toLowerCase() === brand.toLowerCase()).map(x => x.model);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        {/* Top bar */}
        <View className="flex-row items-center justify-between px-5 pt-3 pb-2">
          <Text
            onPress={() => (step === 2 ? setStep(1) : router.back())}
            className="w-14 text-[15px] font-bold text-[#5B4BFF]"
          >
            {step === 2 ? 'Back' : 'Cancel'}
          </Text>
          <Text className={`text-[16px] font-extrabold ${OP.ink}`}>Buy old phone</Text>
          <Text className={`w-14 text-right text-[14px] font-bold ${OP.muted}`}>{step} / 3</Text>
        </View>

        {/* 3-segment progress bar */}
        <View className="mx-5 mb-4 flex-row justify-between">
          {[1, 2, 3].map(s => (
            <View
              key={s}
              className={`h-1 w-[32%] rounded-full ${s <= step ? 'bg-[#5B4BFF]' : 'bg-[#E3E1EC] dark:bg-gray-800'}`}
            />
          ))}
        </View>

        {step === 1 ? (
          <>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 20 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text className={`mb-4 text-[24px] font-extrabold ${OP.ink}`}>Which phone?</Text>

              {role === 'ADMIN' && !authStoreId && (
                <View className="mb-3">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Store</Text>
                  <StoreSelector selectedStoreId={storeId} onSelectStore={setStoreId} />
                </View>
              )}

              {/* IMEI number */}
              <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>IMEI number</Text>
              <View
                style={OP.soft}
                className="mb-3 h-[52px] flex-row items-center rounded-[18px] border-2 border-[#5B4BFF] bg-white px-4 dark:bg-gray-900"
              >
                <TextInput
                  value={imei}
                  onChangeText={val => {
                    setImei(val);
                    if (val.replace(/\s+/g, '').length < 8) setImeiStatus('idle');
                  }}
                  placeholder="35 291108 447120 3"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  style={{ minWidth: 0 }}
                  className={`flex-1 text-[15px] font-medium ${OP.ink}`}
                />
                <Pressable onPress={() => notifyInfo('IMEI scanner coming soon.')}>
                  <Feather name="maximize" size={18} color="#5B4BFF" />
                </Pressable>
              </View>

              {/* IMEI check card */}
              <View
                style={OP.soft}
                className="mb-4 flex-row items-center rounded-[20px] bg-white p-3.5 dark:bg-gray-900"
              >
                <View
                  className={`mr-3 h-9 w-9 items-center justify-center rounded-full ${
                    imeiStatus === 'duplicate' ? 'bg-[#FDF3E3]' : 'bg-[#E8F8EE]'
                  }`}
                >
                  <Feather
                    name={imeiStatus === 'duplicate' ? 'alert-circle' : 'check'}
                    size={17}
                    color={imeiStatus === 'duplicate' ? '#B45309' : '#15803D'}
                  />
                </View>
                <Text className={`flex-1 text-[13px] ${OP.muted}`}>
                  <Text className={`font-bold ${OP.ink}`}>
                    {imeiStatus === 'checking'
                      ? 'Checking IMEI… '
                      : imeiStatus === 'duplicate'
                        ? 'IMEI found. '
                        : 'New IMEI. '}
                  </Text>
                  {imeiStatus === 'duplicate' ? 'Already in old phone records.' : 'Not bought before.'}
                </Text>
              </View>

              {/* Brand & Model */}
              <View className="mb-3 flex-row justify-between">
                <View className="w-[48.5%]">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Brand</Text>
                  <Pressable
                    onPress={() => setPickerModal('brand')}
                    style={OP.soft}
                    className="h-12 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
                  >
                    <Text numberOfLines={1} className={`text-[15px] font-medium ${OP.ink}`}>
                      {brand}
                    </Text>
                    <Feather name="chevron-down" size={17} color="#5B4BFF" />
                  </Pressable>
                </View>
                <View className="w-[48.5%]">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Model</Text>
                  <View
                    style={OP.soft}
                    className="h-12 flex-row items-center rounded-[18px] bg-white px-3.5 dark:bg-gray-900"
                  >
                    <TextInput
                      value={model}
                      onChangeText={setModel}
                      placeholder={availableModels[0] || 'iPhone 13'}
                      placeholderTextColor="#9CA3AF"
                      style={{ minWidth: 0 }}
                      className={`flex-1 text-[15px] font-medium ${OP.ink}`}
                    />
                    {availableModels.length > 0 && (
                      <Pressable onPress={() => setPickerModal('model')} className="ml-1 p-1">
                        <Feather name="chevron-down" size={17} color="#5B4BFF" />
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>

              {/* Storage, RAM & Colour */}
              <View className="mb-4 flex-row justify-between">
                <View className="w-[31.5%]">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Storage</Text>
                  <Pressable
                    onPress={() => setPickerModal('storage')}
                    style={OP.soft}
                    className="h-12 flex-row items-center justify-between rounded-[18px] bg-white px-3 dark:bg-gray-900"
                  >
                    <Text numberOfLines={1} className={`text-[14px] font-medium ${OP.ink}`}>
                      {storage}
                    </Text>
                    <Feather name="chevron-down" size={15} color="#5B4BFF" />
                  </Pressable>
                </View>
                <View className="w-[31.5%]">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>RAM</Text>
                  <Pressable
                    onPress={() => setPickerModal('ram')}
                    style={OP.soft}
                    className="h-12 flex-row items-center justify-between rounded-[18px] bg-white px-3 dark:bg-gray-900"
                  >
                    <Text numberOfLines={1} className={`text-[14px] font-medium ${OP.ink}`}>
                      {ram}
                    </Text>
                    <Feather name="chevron-down" size={15} color="#5B4BFF" />
                  </Pressable>
                </View>
                <View className="w-[31.5%]">
                  <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Colour</Text>
                  <TextInput
                    value={color}
                    onChangeText={setColor}
                    placeholder="Blue"
                    placeholderTextColor="#9CA3AF"
                    style={[OP.soft, { minWidth: 0 }]}
                    className={`h-12 rounded-[18px] bg-white px-3 text-[14px] font-medium dark:bg-gray-900 ${OP.ink}`}
                  />
                </View>
              </View>

              {/* Condition */}
              <Text className={`mb-2 text-[13px] font-semibold ${OP.muted}`}>Condition</Text>
              <View className="mb-4 flex-row justify-between">
                {CONDITIONS.map(c => {
                  const active = condition === c.value;
                  return (
                    <Pressable
                      key={c.value}
                      onPress={() => setCondition(c.value)}
                      style={OP.soft}
                      className={`h-[74px] w-[23.5%] items-center justify-center rounded-[18px] border-2 bg-white dark:bg-gray-900 ${
                        active ? 'border-[#5B4BFF]' : 'border-transparent'
                      }`}
                    >
                      <Feather name={c.icon} size={18} color={active ? '#5B4BFF' : isDark ? '#D1D5DB' : '#15121F'} />
                      <Text numberOfLines={1} className={`mt-1.5 text-[12px] font-bold ${OP.ink}`}>
                        {c.label}
                      </Text>
                      {active && (
                        <View className="absolute -right-1 -top-2 h-[18px] w-[18px] items-center justify-center rounded-full bg-[#5B4BFF]">
                          <Feather name="check" size={11} color="#FFFFFF" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Anything wrong? */}
              <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Anything wrong? (optional)</Text>
              <View
                style={OP.soft}
                className="min-h-[84px] overflow-hidden rounded-[20px] bg-white p-4 dark:bg-gray-900"
              >
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Small scratch on back"
                  placeholderTextColor="#9CA3AF"
                  multiline
                  textAlignVertical="top"
                  style={{ minWidth: 0, width: '100%' }}
                  className={`min-h-[52px] text-[15px] ${OP.ink}`}
                />
              </View>
            </ScrollView>

            <View className="px-5 pb-4 pt-2">
              <Pressable
                onPress={goNext}
                style={OP.soft}
                className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                <Text className="text-[16px] font-bold text-white">Next · Photos</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 20 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text className={`text-[24px] font-extrabold ${OP.ink}`}>Take 6 photos</Text>
              <Text className={`mt-1 mb-4 text-[14px] leading-5 ${OP.muted}`}>
                Manager checks these to fix the price. {doneCount} of 6 done.
              </Text>

              {/* 3x2 photo grid */}
              <View className="mb-5 flex-row flex-wrap justify-between">
                {PHOTO_SLOTS.map(slot => {
                  const uploaded = Boolean(slotPhotos[slot]);
                  const isBusy = uploadingSlot === slot;
                  return (
                    <Pressable
                      key={slot}
                      disabled={Boolean(uploadingSlot)}
                      onPress={() => void handleSlotUpload(slot)}
                      className={`mb-3 h-[96px] w-[31.5%] items-center justify-center rounded-[20px] ${
                        uploaded
                          ? 'bg-[#E8F8EE] dark:bg-emerald-950/50'
                          : 'border-2 border-dashed border-[#D4D1E2] bg-white dark:border-gray-700 dark:bg-gray-900'
                      }`}
                    >
                      {isBusy ? (
                        <>
                          <ActivityIndicator size="small" color="#5B4BFF" />
                          <Text className="mt-1.5 text-[11px] font-bold text-[#5B4BFF]">
                            {formatUploadProgress(uploadProgress)}
                          </Text>
                        </>
                      ) : uploaded ? (
                        <View className="h-full w-full overflow-hidden rounded-[18px]">
                          <Image
                            source={{ uri: slotPhotos[slot] }}
                            style={{ height: '100%', width: '100%' }}
                            resizeMode="cover"
                          />
                          <View className="absolute inset-0 items-center justify-center bg-black/30">
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-[#22C55E]">
                              <Feather name="check" size={14} color="#FFFFFF" />
                            </View>
                            <Text className="mt-1 text-[12px] font-bold text-white">{slot}</Text>
                          </View>
                        </View>
                      ) : (
                        <>
                          <Feather name="camera" size={20} color="#8A869E" />
                          <Text className={`mt-1.5 text-[13px] font-semibold ${OP.muted}`}>{slot}</Text>
                        </>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Online price check */}
              <Text className={`mb-2.5 text-[18px] font-extrabold ${OP.ink}`}>Online price check</Text>
              <View style={OP.soft} className="overflow-hidden rounded-[22px] bg-white dark:bg-gray-900">
                <View className="flex-row items-center px-4 py-3.5">
                  <View className="mr-3 h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEECFF]">
                    <Feather name="globe" size={18} color="#5B4BFF" />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${OP.ink}`}>
                      Cashify price
                    </Text>
                    <Text numberOfLines={1} className={`text-[12px] ${OP.muted}`}>
                      Checked today
                    </Text>
                  </View>
                  <View className="shrink-0 flex-row items-center rounded-xl bg-[#F3F2F8] px-3 py-1.5 dark:bg-gray-800">
                    <Text className={`text-[15px] font-bold ${OP.ink}`}>₹</Text>
                    <TextInput
                      value={cashifyPrice}
                      onChangeText={v => setCashifyPrice(v.replace(/\D/g, ''))}
                      placeholder="19800"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      style={{ minWidth: 0, width: 72 }}
                      className={`ml-1 text-right text-[15px] font-bold ${OP.ink}`}
                    />
                  </View>
                </View>

                <Pressable
                  disabled={uploadingShot}
                  onPress={() => void handleAddScreenshot()}
                  className="flex-row items-center border-t border-gray-100 px-4 py-3.5 dark:border-gray-800"
                >
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                    <Feather name="file-text" size={18} color={isDark ? '#D1D5DB' : '#15121F'} />
                  </View>
                  <View className="mr-2 flex-1">
                    <Text className={`text-[15px] font-bold ${OP.ink}`}>Add screenshot</Text>
                    <Text className={`text-[12px] ${OP.muted}`}>Up to 4 price checks</Text>
                  </View>
                  <View className="rounded-full bg-[#F3F2F8] px-3 py-1 dark:bg-gray-800">
                    <Text className={`text-[12px] font-bold ${OP.muted}`}>
                      {uploadingShot ? 'Uploading…' : `${screenshots.length} added`}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </ScrollView>

            <View className="px-5 pb-4 pt-2">
              <Pressable
                disabled={submitting || Boolean(uploadingSlot)}
                onPress={() => void handleSubmit()}
                style={OP.soft}
                className="h-14 flex-row items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="send" size={17} color="#FFFFFF" />
                    <Text className="ml-2 text-[16px] font-bold text-white">Send to manager for price</Text>
                  </>
                )}
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      {/* Brand / Model / RAM / Storage Picker Modal */}
      <Modal
        visible={Boolean(pickerModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModal(null)}
      >
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="flex-1" onPress={() => setPickerModal(null)} />
          <View className="max-h-[65%] rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${OP.ink}`}>
                {pickerModal === 'brand'
                  ? 'Select brand'
                  : pickerModal === 'model'
                    ? `Select ${brand} model`
                    : pickerModal === 'ram'
                      ? 'Select RAM'
                      : 'Select storage'}
              </Text>
              <Text onPress={() => setPickerModal(null)} className="text-[14px] font-bold text-[#5B4BFF]">
                Close
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="flex-row flex-wrap gap-2.5 pb-4">
                {(pickerModal === 'brand'
                  ? availableBrands
                  : pickerModal === 'model'
                    ? availableModels
                    : pickerModal === 'ram'
                      ? RAMS
                      : STORAGES
                ).map(opt => {
                  const currentVal =
                    pickerModal === 'brand'
                      ? brand
                      : pickerModal === 'model'
                        ? model
                        : pickerModal === 'ram'
                          ? ram
                          : storage;
                  const active = currentVal === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        if (pickerModal === 'brand') {
                          setBrand(opt);
                          setModel('');
                        } else if (pickerModal === 'model') {
                          setModel(opt);
                        } else if (pickerModal === 'ram') {
                          setRam(opt);
                        } else {
                          setStorage(opt);
                        }
                        setPickerModal(null);
                      }}
                      style={active ? undefined : OP.soft}
                      className={`rounded-full px-4 py-2.5 ${active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
                    >
                      <Text className={`text-[14px] font-bold ${active ? 'text-white' : OP.ink}`}>{opt}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
