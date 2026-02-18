import { Text, View } from 'react-native';
import { Card, ProgressBar, OptionTile } from '@/components/ui/Kit';
import type { OldPhoneFormData } from '@/types/oldPhone.types';

export default function Form2Step({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (k: keyof OldPhoneFormData, v: any) => void;
}) {
  // Ensure object exists
  const form2 = (typeof value.cashifyForm2 === 'object' && value.cashifyForm2) || {
    calls: false,
    touch: false,
    originalScreen: false,
  };

  const completed = Object.values(form2).filter(Boolean).length;

  const update = (field: keyof typeof form2) => {
    const newState = { ...form2, [field]: !form2[field] };
    setField('cashifyForm2', newState);
  };

  const tiles = [
    {
      key: 'calls',
      label: 'Call capability- Phone can dail and receive calls',
      image: require('../../assets/images/form2/01.png'),
    },
    {
      key: 'touch',
      label: 'Touch capability - Touch screen is working',
      image: require('../../assets/images/form2/02.png'),
    },
    {
      key: 'originalScreen',
      label: 'Original display - The Display is original and not replaced',
      image: require('../../assets/images/form2/03.png'),
    },
  ] as const;

  return (
    <Card className="mx-4 mb-8">
      <Text className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-1">Cashify Form-2</Text>
      <Text className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">Core Functionality</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-400 mb-4">Tap to mark each check as done.</Text>

      <ProgressBar value={completed} of={3} />

      {/* Grid of selectable tiles */}
      <View className="flex-row flex-wrap justify-between">
        {tiles.map(t => (
          <OptionTile
            key={String(t.key)}
            label={t.label}
            selected={!!form2[t.key]}
            image={t.image}
            severity="none"
            onPress={() => update(t.key)}
          />
        ))}
      </View>
    </Card>
  );
}
