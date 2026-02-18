import { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Card, OptionTile } from '@/components/ui/Kit';
import type { OldPhoneFormData } from '@/types/oldPhone.types';

/* --- Progress chip/bar stays unchanged --- */
function CompletenessProgress({ included, total }: { included: number; total: number }) {
  const pct = (included / total) * 100;
  const label =
    included === total
      ? { text: 'Complete Package', cls: 'bg-green-500', txt: 'text-green-700 dark:text-green-300' }
      : included >= 2
      ? { text: 'Good Package', cls: 'bg-blue-500', txt: 'text-blue-700 dark:text-blue-300' }
      : included === 1
      ? { text: 'Basic Package', cls: 'bg-yellow-500', txt: 'text-yellow-700 dark:text-yellow-300' }
      : { text: 'Device Only', cls: 'bg-gray-400', txt: 'text-gray-600 dark:text-gray-400' };

  return (
    <View className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-xl">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-1">
          <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1">Package Completeness</Text>
          <Text className="text-xs text-gray-600 dark:text-gray-400">
            {included} of {total} original accessories included
          </Text>
        </View>
        <View className={`px-3 py-1 rounded-full ${label.cls}/20`}>
          <Text className={`text-xs font-medium ${label.txt}`}>{label.text}</Text>
        </View>
      </View>

      <View className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-3">
        <View className={`h-3 rounded-full ${label.cls}`} style={{ width: `${pct}%` }} />
      </View>
    </View>
  );
}

export default function AccessoriesStep({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (k: keyof OldPhoneFormData, v: any) => void;
}) {
  const existing = value.accessories || { charger: false, usb: false, box: false };
  const [state, setState] = useState<{ charger: boolean; usb: boolean; box: boolean }>(() =>
    typeof existing === 'object' ? existing : { charger: false, usb: false, box: false },
  );

  // 🔄 Auto-save whenever state changes
  useEffect(() => {
    setField('accessories', state);
  }, [state, setField]);

  const toggle = (k: keyof typeof state) => setState(prev => ({ ...prev, [k]: !prev[k] }));
  const included = useMemo(() => Object.values(state).filter(Boolean).length, [state]);

  const ICONS = {
    charger: require('@/assets/images/accessories/charger.png'),
    usb: require('@/assets/images/accessories/usb.png'),
    box: require('@/assets/images/accessories/box.png'),
  } as const;

  return (
    <Card className="mx-4 mb-8">
      <View className="pb-4 border-b border-gray-100 dark:border-gray-700 mb-4">
        <Text className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">Accessories & Packaging</Text>
        <Text className="text-sm text-gray-600 dark:text-gray-400">
          Original accessories significantly impact device resale value
        </Text>
      </View>

      <CompletenessProgress included={included} total={3} />

      <Text className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">
        Original Accessories - Select all that apply
      </Text>

      {/* 2-column grid using OptionTile’s w-[48%] */}
      <View className="flex-row flex-wrap justify-between">
        <OptionTile
          label="Original Charger"
          selected={state.charger}
          onPress={() => toggle('charger')}
          severity="none"
          image={ICONS.charger}
        />
        <OptionTile
          label="Original USB Cable"
          selected={state.usb}
          onPress={() => toggle('usb')}
          severity="none"
          image={ICONS.usb}
        />
        <OptionTile
          label="Box & Documentation"
          selected={state.box}
          onPress={() => toggle('box')}
          severity="none"
          image={ICONS.box}
        />
      </View>

      {/* (Optional) quick actions */}
      <View className="flex-row gap-3 mt-4">
        <Pressable
          onPress={() => setState({ charger: true, usb: true, box: true })}
          className="flex-1 px-4 py-3 rounded-xl bg-blue-600 items-center justify-center active:bg-blue-700"
          accessibilityRole="button"
          accessibilityLabel="Select all accessories"
        >
          <Text className="text-white text-sm font-bold">Select All (3)</Text>
        </Pressable>
        <Pressable
          onPress={() => setState({ charger: false, usb: false, box: false })}
          className="flex-1 px-4 py-3 rounded-xl border-2 bg-white border-gray-300 dark:bg-gray-800 dark:border-gray-600 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Clear all accessories"
        >
          <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">
            Clear{included ? ` (${included})` : ''}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}
