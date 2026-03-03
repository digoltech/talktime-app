import { Card } from '@/components/ui/Kit';
import { Text, TextInput, useColorScheme } from 'react-native';
import type { OldPhoneFormData } from '@/types/oldPhone.types';
import OldPhoneImageField from '@/components/oldPhone/OldPhoneImageField';

export default function PriceStep({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (k: keyof OldPhoneFormData, v: any) => void;
}) {
  const ph = useColorScheme() === 'dark' ? '#9CA3AF' : '#6B7280';
  const cls =
    'h-14 px-4 rounded-xl text-base text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600';

  return (
    <Card className="mx-4 mb-8">
      <Text className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">Cashify Price</Text>
      <TextInput
        className={cls}
        placeholder="Cashify Price"
        placeholderTextColor={ph}
        value={value.cashifyPrice || ''}
        onChangeText={t => setField('cashifyPrice', t)}
        keyboardType="numeric"
      />
      <OldPhoneImageField
        label="Purchase Receipt / Invoice"
        helperText="Optional: attach the purchase receipt image before saving this phone."
        value={typeof value.purchaseReceipt === 'string' ? value.purchaseReceipt : undefined}
        onChange={(uri) => setField('purchaseReceipt', uri)}
        onClear={() => setField('purchaseReceipt', '')}
      />
    </Card>
  );
}
