import { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useColorScheme } from 'nativewind';
import { CommonHeader } from '@/components/common/CommonHeader';
import { SalesByStore } from '@/components/dashboard/SalesByStore';
import { SalesByEmployee } from '@/components/dashboard/SalesByEmployee';
import { SalesByBrand } from '@/components/dashboard/SalesByBrand';

export default function Analytics() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [activeTab, setActiveTab] = useState<'store' | 'employee' | 'brand'>('store');

  const tabs = [
    { key: 'store', label: 'By Store' },
    { key: 'employee', label: 'By Employee' },
    { key: 'brand', label: 'By Brand' },
  ] as const;

  const renderContent = () => {
    switch (activeTab) {
      case 'store':
        return <SalesByStore />;
      case 'employee':
        return <SalesByEmployee />;
      case 'brand':
        return <SalesByBrand />;
      default:
        return null;
    }
  };

  return (
    <View className="pt-10 flex-1 bg-gray-50 dark:bg-gray-900">
      <CommonHeader title="Sales Analytics" description="View sales performance by different categories" />

      <View
        className={`flex-row mx-4 mt-3 rounded-2xl overflow-hidden ${
          isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white shadow-sm border border-gray-200'
        }`}
      >
        {tabs.map(tab => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              android_ripple={{ color: isDark ? '#333' : '#ddd' }}
              className={`flex-1 py-3 items-center ${isActive ? (isDark ? 'bg-indigo-700' : 'bg-indigo-100') : ''}`}
            >
              <Text
                className={`text-base font-semibold ${
                  isActive ? (isDark ? 'text-white' : 'text-indigo-700') : isDark ? 'text-gray-300' : 'text-gray-600'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        className="flex-1 px-5 py-6"
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </View>
  );
}
