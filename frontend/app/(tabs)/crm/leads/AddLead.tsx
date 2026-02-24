import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';

export default function AddLeadScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [customerId, setCustomerId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ customerId?: string; nextFollowUp?: string }>({});

  const validate = () => {
    const next: { customerId?: string; nextFollowUp?: string } = {};
    if (!customerId.trim()) next.customerId = 'Customer ID is required';
    if (customerId && Number.isNaN(Number(customerId))) next.customerId = 'Customer ID must be a number';
    if (nextFollowUp && Number.isNaN(new Date(nextFollowUp).getTime())) {
      next.nextFollowUp = 'Use ISO datetime format';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async () => {
    if (!accessToken) return;
    if (!validate()) {
      notifyError('Please fix highlighted fields', { title: 'Validation error' });
      return;
    }

    setSaving(true);
    try {
      await leadsService.add(
        {
          brand: brand || undefined,
          color: color || undefined,
          customerId: Number(customerId),
          model: model || undefined,
          nextFollowUp: nextFollowUp || undefined,
        },
        { accessToken },
      );
      notifySuccess('Lead created');
      router.replace('/(tabs)/crm/leads' as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create lead' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Add Lead" description="Create a new customer lead" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <View className="flex-row items-center mb-2">
            <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
              <MaterialIcons name="person-search" size={18} color="#6D00D9" />
            </View>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Lead Source</Text>
          </View>
          <Text className="text-xs text-gray-500 dark:text-gray-400">
            Customer ID is required. Product details help your team prioritize follow-up.
          </Text>
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Lead Details</Text>
          <TextInput
            placeholder="Customer ID"
            value={customerId}
            onChangeText={text => {
              setCustomerId(text);
              if (errors.customerId) setErrors(prev => ({ ...prev, customerId: undefined }));
            }}
            keyboardType="number-pad"
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.customerId ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
            placeholderTextColor="#9CA3AF"
          />
          {!!errors.customerId && <Text className="text-xs text-rose-500 mt-1 mb-3">{errors.customerId}</Text>}
          <TextInput
            placeholder="Brand"
            value={brand}
            onChangeText={setBrand}
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
            placeholderTextColor="#9CA3AF"
          />
          <TextInput
            placeholder="Model"
            value={model}
            onChangeText={setModel}
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
            placeholderTextColor="#9CA3AF"
          />
          <TextInput
            placeholder="Color"
            value={color}
            onChangeText={setColor}
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
            placeholderTextColor="#9CA3AF"
          />
          <TextInput
            placeholder="Next follow-up (ISO datetime)"
            value={nextFollowUp}
            onChangeText={text => {
              setNextFollowUp(text);
              if (errors.nextFollowUp) setErrors(prev => ({ ...prev, nextFollowUp: undefined }));
            }}
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.nextFollowUp ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
            placeholderTextColor="#9CA3AF"
          />
          {!!errors.nextFollowUp && <Text className="text-xs text-rose-500 mt-1">{errors.nextFollowUp}</Text>}
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            Example: 2026-03-01T10:00:00.000Z
          </Text>
        </View>

        <Pressable onPress={onSubmit} disabled={saving} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{saving ? 'Saving...' : 'Create Lead'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
