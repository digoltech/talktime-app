import { useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { Card } from '@/components/ui/Kit';
import { PickerField, PickerModal, PickerItem } from '@/components/ui/PickerModal';
import type { OldPhoneFormData, CashifyForm1Data } from '@/types/oldPhone.types';

const brands = [
  'Apple',
  'Samsung',
  'Google',
  'OnePlus',
  'Xiaomi',
  'Oppo',
  'Vivo',
  'Sony',
  'LG',
  'Poco',
  'Lenovo',
  'Nothing',
  'Motorola',
  'Nokia',
  'Huawei',
  'Realme',
  'Asus',
  'HTC',
  'Honor',
  'BlackBerry',
  'ZTE',
  'Infinix',
  'Tecno',
  'Meizu',
];

const modelsByBrand: Record<string, string[]> = {
  Apple: [
    'iPhone 4',
    'iPhone 4s',
    'iPhone 5',
    'iPhone 5c',
    'iPhone 5s',
    'iPhone SE (2016)',
    'iPhone 6',
    'iPhone 6 Plus',
    'iPhone 6s',
    'iPhone 6s Plus',
    'iPhone 7',
    'iPhone 7 Plus',
    'iPhone 8',
    'iPhone 8 Plus',
    'iPhone X',
    'iPhone XR',
    'iPhone XS',
    'iPhone XS Max',
    'iPhone 11',
    'iPhone 11 Pro',
    'iPhone 11 Pro Max',
    'iPhone SE (2020)',
    'iPhone 12',
    'iPhone 12 mini',
    'iPhone 12 Pro',
    'iPhone 12 Pro Max',
    'iPhone 13',
    'iPhone 13 mini',
    'iPhone 13 Pro',
    'iPhone 13 Pro Max',
    'iPhone 14',
    'iPhone 14 Plus',
    'iPhone 14 Pro',
    'iPhone 14 Pro Max',
    'iPhone 15',
    'iPhone 15 Plus',
    'iPhone 15 Pro',
    'iPhone 15 Pro Max',
    'iPhone SE (2022)',
    'iPhone 16',
    'iPhone 16 Plus',
    'iPhone 16 Pro',
    'iPhone 16 Pro Max',
    'iPhone 17 (rumored)',
  ],
  Samsung: [
    'Galaxy S6',
    'Galaxy S6 Edge',
    'Galaxy S7',
    'Galaxy S7 Edge',
    'Galaxy S8',
    'Galaxy S8+',
    'Galaxy S9',
    'Galaxy S9+',
    'Galaxy S10',
    'Galaxy S10+',
    'Galaxy S10e',
    'Galaxy S20',
    'Galaxy S20+',
    'Galaxy S20 Ultra',
    'Galaxy S21',
    'Galaxy S21+',
    'Galaxy S21 Ultra',
    'Galaxy S22',
    'Galaxy S22+',
    'Galaxy S22 Ultra',
    'Galaxy S23',
    'Galaxy S23+',
    'Galaxy S23 Ultra',
    'Galaxy S24',
    'Galaxy S24+',
    'Galaxy S24 Ultra',
    'Galaxy S25 (rumored)',
    'Galaxy Note 8',
    'Galaxy Note 9',
    'Galaxy Note 10',
    'Galaxy Note 10+',
    'Galaxy Note 20',
    'Galaxy Note 20 Ultra',
    'Galaxy Z Flip',
    'Galaxy Z Flip 3',
    'Galaxy Z Flip 4',
    'Galaxy Z Flip 5',
    'Galaxy Z Flip 6',
    'Galaxy Z Fold',
    'Galaxy Z Fold 2',
    'Galaxy Z Fold 3',
    'Galaxy Z Fold 4',
    'Galaxy Z Fold 5',
    'Galaxy Z Fold 6',
    'Galaxy A50',
    'Galaxy A51',
    'Galaxy A52',
    'Galaxy A53',
    'Galaxy A54',
    'Galaxy A55',
    'Galaxy M31',
    'Galaxy M32',
    'Galaxy M51',
    'Galaxy F13',
    'Galaxy F14',
  ],
  Google: [
    'Pixel',
    'Pixel XL',
    'Pixel 2',
    'Pixel 2 XL',
    'Pixel 3',
    'Pixel 3 XL',
    'Pixel 3a',
    'Pixel 3a XL',
    'Pixel 4',
    'Pixel 4 XL',
    'Pixel 4a',
    'Pixel 4a (5G)',
    'Pixel 5',
    'Pixel 5a',
    'Pixel 6',
    'Pixel 6 Pro',
    'Pixel 6a',
    'Pixel 7',
    'Pixel 7 Pro',
    'Pixel 7a',
    'Pixel 8',
    'Pixel 8 Pro',
    'Pixel 8a',
    'Pixel Fold',
    'Pixel 9',
    'Pixel 9 Pro',
    'Pixel 9 Pro XL',
    'Pixel 9 Pro Fold',
  ],
  OnePlus: [
    'OnePlus One',
    'OnePlus 2',
    'OnePlus 3',
    'OnePlus 3T',
    'OnePlus 5',
    'OnePlus 5T',
    'OnePlus 6',
    'OnePlus 6T',
    'OnePlus 7',
    'OnePlus 7T',
    'OnePlus 7 Pro',
    'OnePlus 7T Pro',
    'OnePlus 8',
    'OnePlus 8T',
    'OnePlus 8 Pro',
    'OnePlus 9',
    'OnePlus 9R',
    'OnePlus 9 Pro',
    'OnePlus 10',
    'OnePlus 10R',
    'OnePlus 10 Pro',
    'OnePlus 11',
    'OnePlus 11R',
    'OnePlus 12',
    'OnePlus 12R',
    'OnePlus Nord',
    'OnePlus Nord N10',
    'OnePlus Nord 2',
    'OnePlus Nord CE',
    'OnePlus Nord CE 2',
    'OnePlus Nord CE 3',
    'OnePlus Open (Fold)',
    'OnePlus Open 2 (rumored)',
  ],
  Xiaomi: [
    'Mi 8',
    'Mi 8 Pro',
    'Mi 9',
    'Mi 9T',
    'Mi 10',
    'Mi 10T',
    'Mi 10 Pro',
    'Mi 11',
    'Mi 11 Ultra',
    'Mi 12',
    'Mi 12S',
    'Mi 13',
    'Mi 13 Pro',
    'Mi 14',
    'Mi 14 Ultra',
    'Xiaomi 12T',
    'Xiaomi 12T Pro',
    'Xiaomi 13T',
    'Xiaomi 13T Pro',
    'Xiaomi 14T',
    'Xiaomi 14T Pro',
    'Redmi Note 7',
    'Redmi Note 7 Pro',
    'Redmi Note 8',
    'Redmi Note 8 Pro',
    'Redmi Note 9',
    'Redmi Note 9S',
    'Redmi Note 10',
    'Redmi Note 10 Pro',
    'Redmi Note 11',
    'Redmi Note 11 Pro',
    'Redmi Note 12',
    'Redmi Note 12 Pro',
    'Redmi Note 13',
    'Redmi Note 13 Pro',
    'Redmi K40',
    'Redmi K40 Pro',
    'Redmi K50',
    'Redmi K50 Pro',
    'Redmi K60',
    'Redmi K70',
    'Redmi K70 Ultra',
  ],
  Oppo: [
    'Find X',
    'Find X2',
    'Find X2 Pro',
    'Find X3',
    'Find X3 Pro',
    'Find X5',
    'Find X5 Pro',
    'Find X6',
    'Find X6 Pro',
    'Find N2 Flip',
    'Find N3 Flip',
    'Reno 5',
    'Reno 5 Pro',
    'Reno 6',
    'Reno 6 Pro',
    'Reno 7',
    'Reno 7 Pro',
    'Reno 8',
    'Reno 8 Pro',
    'Reno 10',
    'Reno 10 Pro',
    'Reno 11',
    'Reno 11 Pro',
    'Reno 12',
    'Reno 12 Pro',
  ],
  Vivo: [
    'X50',
    'X50 Pro',
    'X60',
    'X60 Pro',
    'X70',
    'X70 Pro',
    'X80',
    'X80 Pro',
    'X90',
    'X90 Pro',
    'X100',
    'X100 Pro',
    'V20',
    'V20 Pro',
    'V21',
    'V21e',
    'V25',
    'V25 Pro',
    'V27',
    'V27 Pro',
    'V29',
    'V29 Pro',
    'V30',
    'V30 Pro',
    'Y20',
    'Y21',
    'Y33',
    'Y33s',
    'Y100',
    'Y100 5G',
  ],
  Sony: [
    'Xperia Z',
    'Xperia Z1',
    'Xperia Z2',
    'Xperia Z3',
    'Xperia Z5',
    'Xperia Z5 Compact',
    'Xperia XZ',
    'Xperia XZ1',
    'Xperia XZ2',
    'Xperia XZ2 Compact',
    'Xperia 1',
    'Xperia 1 II',
    'Xperia 1 III',
    'Xperia 1 IV',
    'Xperia 1 V',
    'Xperia 5',
    'Xperia 5 II',
    'Xperia 5 III',
    'Xperia 5 IV',
    'Xperia 5 V',
    'Xperia 10',
    'Xperia 10 II',
    'Xperia 10 III',
    'Xperia Pro-I',
  ],
  LG: [
    'G4',
    'G5',
    'G6',
    'G7 ThinQ',
    'G8 ThinQ',
    'G8X ThinQ',
    'V30',
    'V35 ThinQ',
    'V40',
    'V50',
    'V60',
    'Wing',
    'Velvet',
    'Stylo 6',
  ],
  Poco: [
    'Poco F1',
    'Poco F2 Pro',
    'Poco F3',
    'Poco F3 GT',
    'Poco F4',
    'Poco F4 GT',
    'Poco F5',
    'Poco F5 Pro',
    'Poco F6',
    'Poco X3',
    'Poco X3 NFC',
    'Poco X3 Pro',
    'Poco X4',
    'Poco X4 Pro',
    'Poco X5',
    'Poco X5 Pro',
    'Poco X6',
    'Poco X6 Pro',
  ],
  Lenovo: [
    'Z5',
    'Z5 Pro',
    'Z6',
    'Z6 Pro',
    'K10',
    'K10 Note',
    'K12',
    'K12 Note',
    'K13',
    'Legion Phone Duel',
    'Legion Phone Duel 2',
    'Legion Y90',
    'Legion Y700',
    'Legion Pro 2',
  ],
  Nothing: ['Phone (1)', 'Phone (2)', 'Phone (2a)', 'Phone (2a) Plus', 'Phone (3)', 'Phone (3a) (rumored)'],
  Motorola: [
    'Moto G',
    'Moto G4',
    'Moto G5',
    'Moto G5 Plus',
    'Moto G6',
    'Moto G7',
    'Moto G7 Power',
    'Moto G Power',
    'Moto G Power (2021)',
    'Moto G Stylus',
    'Moto G Stylus (2021)',
    'Moto Edge',
    'Moto Edge+',
    'Moto Edge 20',
    'Moto Edge 20 Pro',
    'Moto Edge 30',
    'Moto Edge 30 Pro',
    'Moto Edge 40',
    'Razr 2019',
    'Razr 5G',
    'Razr 40',
    'Razr 40 Ultra',
    'Razr 50',
    'Razr 50 Ultra',
  ],
  Nokia: [
    'Lumia 1020',
    'Lumia 1520',
    'Nokia 6',
    'Nokia 6.1',
    'Nokia 7',
    'Nokia 7 Plus',
    'Nokia 8',
    'Nokia 8 Sirocco',
    'Nokia 8.3',
    'Nokia 9 PureView',
    'Nokia X30',
    'Nokia G60',
    'Nokia XR20',
    'Nokia C31',
  ],
  Huawei: [
    'P20',
    'P20 Pro',
    'P30',
    'P30 Pro',
    'P40',
    'P40 Pro',
    'P50',
    'P50 Pro',
    'P60',
    'P60 Pro',
    'P70',
    'Mate 20',
    'Mate 20 Pro',
    'Mate 30',
    'Mate 30 Pro',
    'Mate 40',
    'Mate 40 Pro',
    'Mate 50',
    'Mate 50 Pro',
    'Mate 60',
    'Mate 60 Pro',
    'Nova 5',
    'Nova 5T',
    'Nova 7',
    'Nova 7i',
    'Nova 11',
    'Nova 12',
  ],
  Realme: [
    'Realme 5',
    'Realme 5 Pro',
    'Realme 6',
    'Realme 6 Pro',
    'Realme 7',
    'Realme 7 Pro',
    'Realme 8',
    'Realme 8 Pro',
    'Realme 9',
    'Realme 9 Pro',
    'Realme 10',
    'Realme 10 Pro',
    'Realme 11',
    'Realme 11 Pro',
    'Realme 12',
    'Realme 12 Pro',
    'GT Neo 3',
    'GT Neo 3T',
    'GT 5',
    'GT 5 Pro',
    'GT 6',
  ],
  Asus: [
    'Zenfone 5',
    'Zenfone 5Z',
    'Zenfone 6',
    'Zenfone 7',
    'Zenfone 7 Pro',
    'Zenfone 8',
    'Zenfone 8 Flip',
    'Zenfone 9',
    'Zenfone 10',
    'ROG Phone 3',
    'ROG Phone 5',
    'ROG Phone 5s',
    'ROG Phone 6',
    'ROG Phone 6 Pro',
    'ROG Phone 7',
    'ROG Phone 7 Ultimate',
    'ROG Phone 8',
    'ROG Phone 8 Pro',
  ],
  HTC: ['HTC One M7', 'HTC One M8', 'HTC One M9', 'U11', 'U11+', 'U12+', 'Desire 20 Pro', 'U23 Pro', 'Wildfire E3'],
  Honor: [
    'Honor 8X',
    'Honor 9X',
    'Honor 10',
    'Honor 20',
    'Honor 20 Pro',
    'Honor 30',
    'Honor 50',
    'Honor 60',
    'Honor 70',
    'Honor 80',
    'Honor 90',
    'Magic 4',
    'Magic 4 Pro',
    'Magic 5',
    'Magic 5 Pro',
    'Magic 6',
    'Magic 6 Pro',
    'Magic V2',
  ],
};

const variants = [
  '4GB/64GB',
  '4GB/128GB',
  '6GB/128GB',
  '6GB/256GB',
  '8GB/128GB',
  '8GB/256GB',
  '8GB/512GB',
  '8GB/1TB',
  '8GB/2TB',
  '12GB/128GB',
  '12GB/256GB',
  '12GB/512GB',
  '12GB/1TB',
  '12GB/2TB',
  '16GB/256GB',
  '16GB/512GB',
  '16GB/1TB',
  '16GB/2TB',
];

const colors = [
  'Black',
  'White',
  'Silver',
  'Gold',
  'Space Gray',
  'Rose Gold',
  'Blue',
  'Green',
  'Red',
  'Purple',
  'Yellow',
  'Pink',
  'Gray',
  'Brown',
  'Orange',
  'Cyan',
  'Turquoise',
  'Violet',
];

export function validateForm1(v: OldPhoneFormData): string[] {
  const f = v.cashifyForm1;
  const errs: string[] = [];
  if (!f?.brand?.trim()) errs.push('Brand is required');
  if (!f?.series?.trim()) errs.push('Model is required');
  if (!f?.color?.trim()) errs.push('Color is required');
  if (!f?.variant?.ram || !f?.variant?.storage) errs.push('RAM / Storage is required');
  return errs;
}

export default function Form1Step({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (k: keyof OldPhoneFormData, v: any) => void;
}) {
  const [brandOpen, setBrandOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [manualModel, setManualModel] = useState(false);
  const [manualColor, setManualColor] = useState(false);

  const current: CashifyForm1Data = value.cashifyForm1 ?? {
    brand: '',
    series: '',
    color: '',
    variant: { ram: '', storage: '' },
  };
  const brand = current.brand;
  const series = current.series;
  const color = current.color || '';
  const variantLabel =
    current.variant.ram && current.variant.storage ? `${current.variant.ram}/${current.variant.storage}` : '';

  const makeItems = (arr: string[]): PickerItem[] => arr.map(s => ({ label: s, value: s }));

  const save = (update: Partial<CashifyForm1Data>) => {
    const prev: CashifyForm1Data = value.cashifyForm1 ?? {
      brand: '',
      series: '',
      color: '',
      variant: { ram: '', storage: '' },
    };
    const merged: CashifyForm1Data = {
      ...prev,
      ...(update.brand !== undefined ? { brand: update.brand } : null),
      ...(update.series !== undefined ? { series: update.series } : null),
      ...(update.color !== undefined ? { color: update.color } : null),
      variant: update.variant ? { ...prev.variant, ...update.variant } : prev.variant,
    };
    setField('cashifyForm1', merged);

    // Sync with root form data
    if (update.brand !== undefined) setField('brand', update.brand);
    if (update.series !== undefined) setField('model', update.series);
    if (update.color !== undefined) setField('color', update.color);
    if (update.variant?.ram !== undefined) setField('ram', update.variant.ram);
    if (update.variant?.storage !== undefined) setField('storage', update.variant.storage);
  };

  const handleNext = () => {
    const errs = validateForm1(value);
    if (errs.length > 0) {
      Alert.alert('Validation Errors', errs.join('\n'));
    } else {
      // Proceed to next step or handle as needed; for now, just alert success
      Alert.alert('Success', 'Form is valid!');
    }
  };

  const reqChip = <Text className="ml-1 text-red-500">*</Text>;
  const input =
    'h-12 px-4 rounded-xl text-base text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-600';

  return (
    <Card className="mx-4 mb-8">
      <Text className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">Cashify Form-1</Text>

      {/* Brand (required) */}
      <View className="mb-3">
        <PickerField label="Select Brand" value={brand} onOpen={() => setBrandOpen(true)} />
      </View>

      {/* Model (required) */}
      <View className="mb-3">
        {!manualModel ? (
          <>
            <PickerField label="Select Model" value={series} onOpen={() => setModelOpen(true)} />
            <Pressable onPress={() => setManualModel(true)} className="mt-2">
              <Text className="text-xs text-blue-600 dark:text-blue-400">Type model manually</Text>
            </Pressable>
          </>
        ) : (
          <View>
            <TextInput
              className={input}
              placeholder={brand ? `Type ${brand} model` : 'Type model'}
              value={series}
              onChangeText={t => save({ series: t })}
              autoCapitalize="words"
            />
            <Pressable onPress={() => setManualModel(false)} className="mt-2">
              <Text className="text-xs text-gray-500">Back to model list</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Color (required) */}
      <View className="mb-3">
        {!manualColor ? (
          <>
            <PickerField label="Select Color" value={color} onOpen={() => setColorOpen(true)} />
            <Pressable onPress={() => setManualColor(true)} className="mt-2">
              <Text className="text-xs text-blue-600 dark:text-blue-400">Type color manually</Text>
            </Pressable>
          </>
        ) : (
          <View>
            <TextInput
              className={input}
              placeholder="Type color"
              value={color}
              onChangeText={t => save({ color: t })}
              autoCapitalize="words"
            />
            <Pressable onPress={() => setManualColor(false)} className="mt-2">
              <Text className="text-xs text-gray-500">Back to color list</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Variant (required) */}
      <View className="mb-3">
        <PickerField label="Select RAM / Storage" value={variantLabel} onOpen={() => setVariantOpen(true)} />
      </View>

      {/* Modals */}
      <PickerModal
        title="Brand"
        visible={brandOpen}
        items={makeItems(brands)}
        onClose={() => setBrandOpen(false)}
        onSelect={b => {
          save({ brand: b, series: '', color: '', variant: { ram: '', storage: '' } });
          setManualModel(false);
          setManualColor(false);
        }}
      />

      <PickerModal
        title="Model"
        visible={modelOpen}
        items={[...makeItems(modelsByBrand[brand] || []), { label: '— Type model manually —', value: '__manual__' }]}
        onClose={() => setModelOpen(false)}
        onSelect={m => {
          if (m === '__manual__') {
            setModelOpen(false);
            setManualModel(true);
          } else {
            save({ series: m, variant: { ram: '', storage: '' } });
            setManualModel(false);
          }
        }}
      />

      <PickerModal
        title="Color"
        visible={colorOpen}
        items={[...makeItems(colors), { label: '— Type color manually —', value: '__manual__' }]}
        onClose={() => setColorOpen(false)}
        onSelect={c => {
          if (c === '__manual__') {
            setColorOpen(false);
            setManualColor(true);
          } else {
            save({ color: c });
            setManualColor(false);
          }
        }}
      />

      <PickerModal
        title="Configuration"
        visible={variantOpen}
        items={makeItems(variants)}
        onClose={() => setVariantOpen(false)}
        onSelect={v => {
          const [ram, storage] = v.split('/');
          save({ variant: { ram: ram ?? '', storage: storage ?? '' } });
        }}
      />
    </Card>
  );
}
