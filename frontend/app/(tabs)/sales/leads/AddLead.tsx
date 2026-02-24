import { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';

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

  const onSubmit = async () => {
    if (!accessToken) return;
    if (!customerId) {
      notifyError('Customer ID is required', { title: 'Validation error' });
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
      router.replace('/(tabs)/sales/leads' as any);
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
        <TextInput
          placeholder="Customer ID"
          value={customerId}
          onChangeText={setCustomerId}
          keyboardType="number-pad"
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Brand"
          value={brand}
          onChangeText={setBrand}
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Model"
          value={model}
          onChangeText={setModel}
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Color"
          value={color}
          onChangeText={setColor}
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
          placeholderTextColor="#9CA3AF"
        />
        <TextInput
          placeholder="Next follow-up (ISO datetime)"
          value={nextFollowUp}
          onChangeText={setNextFollowUp}
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-4 border border-gray-200 dark:border-gray-800"
          placeholderTextColor="#9CA3AF"
        />

        <Pressable onPress={onSubmit} disabled={saving} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{saving ? 'Saving...' : 'Create Lead'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
