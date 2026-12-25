import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ink, muted, soft } from '@/components/stock/kit';
import newPhoneService from '@/services/newPhone.service';
import { StoreSelector } from '@/components/common/StoreSelector';
import { formatUploadProgress, uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';

type Type = { color: string; price: string; ram: string; stock: string; stockThreshold: string; storage: string };
const blank: Type = { color: '', price: '', ram: '8GB', stock: '', stockThreshold: '2', storage: '128GB' };
const brands = ['Samsung', 'Apple', 'Xiaomi', 'Vivo', 'Oppo', 'More'];
const RAM_OPTIONS = [
  { label: '4 GB', value: '4GB' },
  { label: '6 GB', value: '6GB' },
  { label: '8 GB', value: '8GB' },
  { label: '12 GB', value: '12GB' },
];
const STORAGE_OPTIONS = [
  { label: '64 GB', value: '64GB' },
  { label: '128 GB', value: '128GB' },
  { label: '256 GB', value: '256GB' },
  { label: '512 GB', value: '512GB' },
];

function Choice({ on, onPress, title, width }: { on: boolean; onPress: () => void; title: string; width: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={soft}
      className={`${width} h-12 mb-2.5 rounded-2xl border-2 items-center justify-center bg-white dark:bg-gray-900 ${
        on ? 'border-[#5B4BFF]' : 'border-transparent'
      }`}
    >
      <Text className={`text-sm font-bold ${ink}`}>{title}</Text>
      {on && (
        <View className="absolute -top-2 -right-1 w-[18px] h-[18px] rounded-full items-center justify-center bg-[#5B4BFF]">
          <Feather name="check" size={12} color="#FFFFFF" />
        </View>
      )}
    </Pressable>
  );
}

function Field({
  focused = false,
  label,
  ...rest
}: React.ComponentProps<typeof TextInput> & { focused?: boolean; label: string }) {
  return (
    <View className="w-full mb-3">
      <Text className={`mb-1.5 text-[13px] font-semibold ${muted}`}>{label}</Text>
      <TextInput
        {...rest}
        placeholderTextColor="#9CA3AF"
        style={{ minWidth: 0 }}
        className={`h-12 px-4 rounded-2xl bg-white dark:bg-gray-900 text-[15px] border-2 ${
          focused ? 'border-[#5B4BFF]' : 'border-transparent'
        } ${ink}`}
      />
    </View>
  );
}

export default function AddNewPhone() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const [store, setStore] = useState('');
  const [brand, setBrand] = useState('Samsung');
  const [other, setOther] = useState('');
  const [model, setModel] = useState('');
  const [link, setLink] = useState('');
  const [basePhoto, setBasePhoto] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoProgress, setPhotoProgress] = useState<number | null>(null);
  const [types, setTypes] = useState<Type[]>([blank]);
  const [saving, setSaving] = useState(false);

  const set = (i: number, key: keyof Type, value: string) =>
    setTypes(list => list.map((t, n) => (n === i ? { ...t, [key]: value } : t)));

  const handlePickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        return notifyError('Media library access is required to upload a phone photo.', {
          title: 'Permission needed',
        });
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.85,
      });
      if (result.canceled || !result.assets.length) return;

      const asset = result.assets[0];
      setUploadingPhoto(true);
      setPhotoProgress(0);
      const [uploadedUrl] = await uploadFilesToSupabaseStorage(
        [
          {
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: asset.mimeType || 'image/jpeg',
          },
        ],
        {
          accessToken,
          bucket: 'old-phone-media',
          fileNamePrefix: 'new-phone',
          folder: 'old-phones/photos',
          onProgress: ({ progress }) => setPhotoProgress(progress),
        },
      );
      if (uploadedUrl) {
        setBasePhoto(uploadedUrl);
        notifySuccess('Photo uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload photo' });
    } finally {
      setUploadingPhoto(false);
      setPhotoProgress(null);
    }
  };

  const [baseType, ...extraTypes] = types;
  const baseInputStock = Number(baseType?.stock || 0);
  const extraStock = extraTypes.reduce((sum, t) => sum + Number(t.stock || 0), 0);
  const remainingBaseStock = baseInputStock - extraStock;

  const save = async () => {
    const name = brand === 'More' ? other.trim() : brand;
    const shop = Number(role === 'ADMIN' ? store : storeId);
    if (!name || !model.trim()) return notifyError('Enter brand and model name');
    if (!shop) return notifyError('Select a store');
    if (types.some(t => !t.color.trim() || !(Number(t.price) > 0) || t.stock === '')) {
      return notifyError('Enter colour, price and quantity for every type');
    }
    if (remainingBaseStock < 0) {
      return notifyError(`Variant stock (${extraStock}) cannot exceed base model stock (${baseInputStock}).`, {
        title: 'Stock Exceeded',
      });
    }

    setSaving(true);
    try {
      await newPhoneService.add(
        {
          baseColor: baseType.color.trim(),
          basePhoto: basePhoto || undefined,
          basePrice: Number(baseType.price),
          baseRam: baseType.ram,
          baseStorage: baseType.storage,
          brand: name,
          model: model.trim(),
          phoneLink: link.trim() || undefined,
          storeId: shop,
          totalStock: baseInputStock,
          variants: [
            {
              color: baseType.color.trim(),
              isBase: true,
              price: Number(baseType.price),
              ram: baseType.ram,
              stock: remainingBaseStock,
              stockThreshold: Number(baseType.stockThreshold || 0),
              storage: baseType.storage,
            },
            ...extraTypes.map(t => ({
              color: t.color.trim(),
              isBase: false,
              price: Number(t.price),
              ram: t.ram,
              stock: Number(t.stock),
              stockThreshold: Number(t.stockThreshold || 0),
              storage: t.storage,
            })),
          ],
        } as any,
        undefined,
        { accessToken },
      );
      notifySuccess('Phone added', `${name} ${model}`);
      router.replace('/(tabs)/newPhone');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not add the phone' });
    } finally {
      setSaving(false);
    }
  };

  const heading = `mb-2 text-[13px] font-semibold ${muted}`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-5">
          <Text onPress={() => router.back()} className="text-[15px] font-bold text-[#5B4BFF]">
            Cancel
          </Text>
          <Text className={`text-base font-bold ${ink}`}>Add phone</Text>
          <Text onPress={saving ? undefined : save} className="text-[15px] font-bold text-[#5B4BFF]">
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </View>

        <View className="flex-row items-center mb-5">
          <Pressable
            accessibilityLabel="Photo"
            disabled={uploadingPhoto}
            onPress={() => void handlePickPhoto()}
            style={soft}
            className="w-20 h-20 mr-3.5 rounded-3xl items-center justify-center bg-white dark:bg-gray-900 overflow-hidden"
          >
            {basePhoto ? (
              <Image source={{ uri: basePhoto }} style={{ height: '100%', width: '100%' }} resizeMode="cover" />
            ) : (
              <>
                <Feather name="camera" size={24} color="#8A869E" />
                <Text className={`mt-1 text-[11px] font-semibold ${muted}`}>
                  {uploadingPhoto ? formatUploadProgress(photoProgress) : 'Photo'}
                </Text>
              </>
            )}
          </Pressable>
          <View className="flex-1">
            <Text className={`text-[13px] leading-5 ${muted}`}>
              {uploadingPhoto
                ? `Uploading photo (${formatUploadProgress(photoProgress)})…`
                : basePhoto
                  ? 'Photo uploaded. Tap the picture to change it.'
                  : 'Add one clear photo. It shows in stock list and bill.'}
            </Text>
            {!!basePhoto && !uploadingPhoto && (
              <Text onPress={() => setBasePhoto('')} className="mt-1 text-[12px] font-bold text-[#D93025]">
                Remove photo
              </Text>
            )}
          </View>
        </View>

        {role === 'ADMIN' && (
          <View className="mb-3">
            <Text className={heading}>Store</Text>
            <StoreSelector selectedStoreId={store} onSelectStore={setStore} />
          </View>
        )}

        <Text className={heading}>Brand</Text>
        <View className="flex-row flex-wrap justify-between mb-1">
          {brands.map(b => (
            <Choice key={b} title={b} width="w-[31.5%]" on={brand === b} onPress={() => setBrand(b)} />
          ))}
        </View>
        {brand === 'More' && <Field label="Brand name" value={other} onChangeText={setOther} />}
        <Field label="Model name" value={model} onChangeText={setModel} placeholder="Galaxy A35 5G" />
        <Field
          label="Phone link (optional)"
          value={link}
          onChangeText={setLink}
          placeholder="https://..."
          autoCapitalize="none"
        />

        {types.map((t, i) => (
          <View key={i} className={i > 0 ? 'mt-3 pt-3 border-t border-gray-200 dark:border-gray-800' : ''}>
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-[13px] font-bold text-[#5B4BFF]">
                {i === 0 ? 'Base model (Main stock)' : `Variant #${i}`}
              </Text>
              {i > 0 && (
                <Text
                  onPress={() => setTypes(list => list.filter((_, n) => n !== i))}
                  className="text-[13px] font-bold text-[#C62828]"
                >
                  Remove
                </Text>
              )}
            </View>

            <Text className={heading}>RAM</Text>
            <View className="flex-row justify-between mb-1">
              {RAM_OPTIONS.map(o => (
                <Choice
                  key={o.value}
                  title={o.label}
                  width="w-[23.5%]"
                  on={t.ram === o.value}
                  onPress={() => set(i, 'ram', o.value)}
                />
              ))}
            </View>

            <Text className={heading}>Storage</Text>
            <View className="flex-row justify-between mb-1">
              {STORAGE_OPTIONS.map(o => (
                <Choice
                  key={o.value}
                  title={o.label}
                  width="w-[23.5%]"
                  on={t.storage === o.value}
                  onPress={() => set(i, 'storage', o.value)}
                />
              ))}
            </View>

            <View className="flex-row flex-wrap justify-between">
              {(
                [
                  ['color', 'Colour', i === 0 ? 'Black' : 'Orange'],
                  ['price', 'Price (₹)', '30999'],
                  ['stock', 'How many?', i === 0 ? '20' : '5'],
                  ['stockThreshold', 'Alert when below', '2'],
                ] as const
              ).map(([key, fieldLabel, placeholder]) => (
                <View key={key} className="w-[48.5%]">
                  <Field
                    label={fieldLabel}
                    placeholder={placeholder}
                    value={t[key]}
                    keyboardType={key === 'color' ? 'default' : 'numeric'}
                    onChangeText={v => set(i, key, key === 'color' ? v : v.replace(/\D/g, ''))}
                  />
                </View>
              ))}
            </View>

            {i === 0 && (
              <View className="mb-3 rounded-2xl bg-[#EEECFF] dark:bg-violet-950/40 px-3.5 py-2.5">
                <Text className="text-[12px] leading-4 text-[#4338CA] dark:text-violet-300">
                  Base stock rule: Enter total stock in Base model (e.g. Black = 20). Adding a variant (e.g. Orange = 5)
                  deducts from base stock (Black becomes 15).
                </Text>
                {extraTypes.length > 0 && (
                  <Text
                    className={`mt-1 text-[12px] font-bold ${
                      remainingBaseStock < 0 ? 'text-[#D93025]' : 'text-[#5B4BFF]'
                    }`}
                  >
                    Base remaining: {remainingBaseStock} ({baseInputStock} − {extraStock} in variants)
                  </Text>
                )}
              </View>
            )}
          </View>
        ))}

        <Pressable
          onPress={() => setTypes(list => [...list, { ...blank }])}
          className="flex-row items-center justify-center py-3 mt-1"
        >
          <Feather name="plus" size={18} color="#5B4BFF" />
          <Text className="ml-1.5 text-[15px] font-bold text-[#5B4BFF]">Add more colours / sizes</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
