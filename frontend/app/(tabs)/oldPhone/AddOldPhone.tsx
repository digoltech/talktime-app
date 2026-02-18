import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, View, Text, Pressable } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Toast from 'react-native-toast-message';
import { useColorScheme } from 'nativewind';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import type { OldPhoneFormData as FormData } from '@/types/oldPhone.types';
import { useWizard, StepConfig } from '@/components/wizard/useWizard';
import { Button } from '@/components/ui/Button';

// STEP COMPONENTS (presentational; no router hooks inside)
import BasicInfoStep from '@/components/oldPhone/BasicInfoStep';
import Form1Step from '@/components/oldPhone/cashifyForm1';
import Form2Step from '@/components/oldPhone/cashifyForm2';
import Form3Step from '@/components/oldPhone/cashifyForm3';
import Form4Step from '@/components/oldPhone/cashifyForm4';
import AccessoriesStep from '@/components/oldPhone/AccessoriesForm';
import PriceStep from '@/components/oldPhone/PriceForm';

const initialForm: FormData = {
  brand: '',
  model: '',
  photos: [],
  storeId: '',
  cashifyForm1: undefined,
  cashifyForm2: undefined,
  cashifyForm3: undefined,
  cashifyForm4: undefined,
  accessories: undefined,
  // optional fields you were using:
  imei: '',
  color: '',
  storage: '',
  ram: '',
  condition: '',
  customerId: '',
  basePrice: '',
  purchaseReceipt: '',
  paymentProof: '',
  cashifyPrice: '',
};

// --- helpers: validation ---
const isBlank = (v?: string | number | null) => !String(v ?? '').trim();
const is15DigitIMEI = (v?: string) => !!v && /^[0-9]{15}$/.test(v);

export default function AddOldPhone() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { accessToken } = useAuth();

  // step validations (keep simple + explicit)
  const steps: StepConfig<FormData>[] = [
    {
      id: 'basic',
      title: 'Device Information',
      render: ({ value, setField }) => <BasicInfoStep value={value} setField={setField} />,
      validate: v => {
        const errs: string[] = [];
        if (!is15DigitIMEI(v.imei)) errs.push('IMEI must be a 15-digit number');
        // if (isBlank(v.brand)) errs.push('Brand is required');
        // if (isBlank(v.model)) errs.push('Model is required');
        if (isBlank(v.storeId)) errs.push('Store ID is required');
        return errs;
      },
    },
    {
      id: 'form1',
      title: 'Device Specification',
      render: ({ value, setField }) => <Form1Step value={value} setField={setField} />,
      validate: v => {
        const errs: string[] = [];
        const c1: any = v.cashifyForm1;
        if (!c1 || isBlank(c1.brand)) errs.push('Select a brand in Device Specification');
        if (!c1 || isBlank(c1.series)) errs.push('Select or enter a model in Device Specification');
        if (!c1 || isBlank(c1.color)) errs.push('Select a color in Device Specification');
        if (!c1 || isBlank(c1?.variant?.ram) || isBlank(c1?.variant?.storage)) {
          errs.push('Select RAM/Storage in Device Specification');
        }
        return errs;
      },
    },
    {
      id: 'form2',
      title: 'Core Functionality',
      render: ({ value, setField }) => <Form2Step value={value} setField={setField} />,
      validate: () => [],
    },
    {
      id: 'form3',
      title: 'Device Condition',
      render: ({ value, setField }) => <Form3Step value={value} setField={setField} />,
      validate: () => [],
    },
    {
      id: 'form4',
      title: 'Functional Assessment',
      render: ({ value, setField }) => (
        <Form4Step value={value} setField={(field, value) => setField(field as keyof FormData, value)} />
      ),
      validate: () => [],
    },
    {
      id: 'accessories',
      title: 'Accessories & Packaging',
      render: ({ value, setField }) => <AccessoriesStep value={value} setField={setField} />,
      validate: () => [],
    },
    {
      id: 'price',
      title: 'Cashify Price',
      render: ({ value, setField }) => <PriceStep value={value} setField={setField} />,
      validate: () => [],
    },
  ];

  const onSubmit = async (payload: FormData) => {
    try {
      const body = {
        ...payload,
        cashifyPrice: payload.cashifyPrice ? Number(payload.cashifyPrice) : undefined,
        basePrice: payload.basePrice ? Number(payload.basePrice) : undefined,
        customerId: payload.customerId ? Number(payload.customerId) : undefined,
        storeId: Number(payload.storeId),
        cashifyForm1: payload.cashifyForm1 || undefined,
        cashifyForm2: payload.cashifyForm2 || undefined,
        cashifyForm3: payload.cashifyForm3 || undefined,
        cashifyForm4: payload.cashifyForm4 || undefined,
        accessories: payload.accessories || undefined,
      };
      console.log('Submitting old phone:', body);

      const res = await api.post('/oldPhones/add', body, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      Toast.show({ type: 'success', text1: 'Added', text2: res.data?.message ?? 'Saved successfully' });
      router.push('/(tabs)/oldPhone');
    } catch (err: any) {
      const serverMsg = err?.response?.data?.message;
      Toast.show({
        type: 'error',
        text1: 'Submit failed',
        text2: serverMsg || err?.message || 'Something went wrong while saving',
      });
    }
  };

  const wizard = useWizard<FormData>(steps, initialForm, onSubmit);
  const totalSteps = wizard.steps.length;
  const currentStep = wizard.index + 1;

  const goNext = async () => {
    const result = await wizard.next();
    if (result && !result.ok) {
      Toast.show({
        type: 'error',
        text1: 'Validation Error',
        text2: result.errors.join('\n'),
      });
    }
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-900">
      <SafeAreaView className="flex-1">
        <View className="relative px-6 pb-4">
          <Text className="text-lg text-gray-600 dark:text-gray-400 text-center mt-2">
            Step {currentStep} of {totalSteps}
          </Text>
        </View>

        {/* Active step (presentational; no nav hooks inside) */}
        {wizard.step.render({ value: wizard.data, setField: wizard.setField })}

        <View className="mx-6 mb-8 flex-row justify-between">
          {wizard.index > 0 && (
            <Button title="Back" variant="disabled" size="small" onPress={wizard.back} disabled={wizard.loading} />
          )}
          <Button
            title={currentStep < totalSteps ? 'Next' : wizard.loading ? 'Saving…' : 'Add Phone'}
            variant="success"
            size="small"
            onPress={goNext}
            disabled={wizard.loading}
          />
        </View>
      </SafeAreaView>
    </ScrollView>
  );
}
