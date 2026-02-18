import { View, Text } from 'react-native';

import type { SpecificationsSectionProps } from '@/types/newPhone.types';

import { Dropdown } from '@/components/ui/Dropdown';
import { InputField } from '@/components/ui/InputField';

const osOptions = ['IOS', 'ANDROID'];
const screenTypeOptions = [
  'LCD',
  'IPS LCD',
  'TFT LCD',
  'OLED',
  'pOLED',
  'AMOLED',
  'LTPO AMOLED',
  'Super AMOLED',
  'Dynamic AMOLED',
  'Retina',
];
const refreshRateOptions = ['30Hz', '60Hz', '90Hz', '120Hz', '144Hz'];
const warrantyPeriodOptions = Array.from({ length: 12 }, (_, i) => `${i + 1} month${i + 1 === 1 ? '' : 's'}`);

export function SpecificationsSection({ handleSpecChange, spec }: SpecificationsSectionProps) {
  return (
    <View className="mx-6 mb-8">
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
        Specifications
      </Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6">
        <InputField
          placeholder="Photo URLs (comma-separated)"
          value={spec.photos.join(', ')}
          onChangeText={text => handleSpecChange('photos', text ? text.split(',').map(s => s.trim()) : [])}
        />
        <InputField
          placeholder="Resolution (e.g., 1080x2400)"
          value={spec.resolution}
          onChangeText={text => handleSpecChange('resolution', text)}
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Screen Type</Text>
        <Dropdown
          options={screenTypeOptions}
          selectedValue={spec.screenType || ''}
          onSelect={value => handleSpecChange('screenType', value)}
          placeholder="Select Screen Type"
        />
        <InputField
          placeholder="Screen Size (e.g., 6.5)"
          value={spec.screenSize}
          onChangeText={text => handleSpecChange('screenSize', text)}
          keyboardType="numeric"
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Screen Refresh Rate(Hz)</Text>
        <Dropdown
          options={refreshRateOptions}
          selectedValue={spec.refreshRate || 'Hz'}
          onSelect={value => handleSpecChange('refreshRate', value)}
          placeholder="Select Refresh Rate (Hz)"
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Operating System (e.g., ANDROID | IOS)
        </Text>
        <Dropdown
          options={osOptions}
          selectedValue={spec.os || ''}
          onSelect={value => handleSpecChange('os', value)}
          placeholder="Select Operating System"
        />
        <InputField
          placeholder="OS Version (e.g., 15)"
          value={spec.osVersion}
          onChangeText={text => handleSpecChange('osVersion', text)}
        />
        <InputField
          placeholder="Battery (e.g., 5000mAh)"
          value={spec.battery}
          onChangeText={text => handleSpecChange('battery', text)}
        />
        <InputField
          placeholder="Processor"
          value={spec.processor}
          onChangeText={text => handleSpecChange('processor', text)}
        />
        <InputField
          placeholder="Front Camera (e.g., 12MP)"
          value={spec.frontCamera}
          onChangeText={text => handleSpecChange('frontCamera', text)}
        />
        <InputField
          placeholder="Rear Camera (e.g., 48MP)"
          value={spec.rearCamera}
          onChangeText={text => handleSpecChange('rearCamera', text)}
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Company Warranty Period</Text>
        <Dropdown
          options={warrantyPeriodOptions}
          selectedValue={spec.companyWarrantyPeriod ? `${spec.companyWarrantyPeriod} month` : 0}
          onSelect={value => handleSpecChange('companyWarrantyPeriod', Number(value))}
          placeholder="Select Company Warranty Period"
        />
        <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Shop Warranty Period</Text>
        <Dropdown
          options={warrantyPeriodOptions}
          selectedValue={spec.shopWarrantyPeriod ? `${spec.shopWarrantyPeriod} month` : 0}
          onSelect={value => handleSpecChange('shopWarrantyPeriod', Number(value))}
          placeholder="Select Shop Warranty Period"
        />
      </View>
    </View>
  );
}
