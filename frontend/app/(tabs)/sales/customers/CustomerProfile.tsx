import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, Pressable, View, Text, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import type { CustomerDetails } from '@/types/customer.types';

import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const formatLabel = (value?: string | null) => (value ? value.replaceAll('_', ' ') : '');

export default function CustomerProfile() {
  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/customers/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        setCustomer(response.data?.data || response.data?.customer || null);
      } catch (error: any) {
        notifyError('Failed to load customer details', { title: 'Error' });
        if (error.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push('/(tabs)/sales/customers');
        }
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchCustomer();
    }
  }, [accessToken, id]);

  if (loading) return <DetailSkeleton />;



  if (!customer) {
    return null;
  }

  const leadStatuses = customer.leads.map(lead => lead.pipelineStage || lead.status);
  const openLeadCount = leadStatuses.filter(status => !['WON', 'LOST'].includes(status)).length;
  const wonLeadCount = leadStatuses.filter(status => status === 'WON').length;
  const lostLeadCount = leadStatuses.filter(status => status === 'LOST').length;
  const latestActivity = customer.activities?.[0]?.createdAt || customer.lastInteraction || null;

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} className="px-5" showsVerticalScrollIndicator={false}>
        <View className="pt-6 pb-4 bg-white dark:bg-gray-900 shadow-md">
          <View className="flex-row items-center justify-between px-4 pt-12">
            <Pressable
              onPress={() => router.back()}
              className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center shadow-sm"
            >
              <FontAwesome name="arrow-left" size={20} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
            <View className="flex-1 items-center">
              <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">
                {customer.name || 'Customer Profile'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-sm mt-1">View Customer details</Text>
            </View>
            <View className="w-12 h-12" />
          </View>
        </View>
        <View className="flex-row items-center justify-between px-4 mt-4 mb-6">
          <Text className="text-lg font-semibold text-gray-900 dark:text-white">Customer ID: {id}</Text>
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">CRM Relationship Summary</Text>
          <View className="flex-row flex-wrap mb-3">
            <View className="px-3 py-2 rounded-full bg-amber-100 dark:bg-amber-900 mr-2 mb-2">
              <Text className="text-xs font-semibold text-amber-700 dark:text-amber-200">Open Leads: {openLeadCount}</Text>
            </View>
            <View className="px-3 py-2 rounded-full bg-emerald-100 dark:bg-emerald-900 mr-2 mb-2">
              <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-200">Won: {wonLeadCount}</Text>
            </View>
            <View className="px-3 py-2 rounded-full bg-rose-100 dark:bg-rose-900 mr-2 mb-2">
              <Text className="text-xs font-semibold text-rose-700 dark:text-rose-200">Lost: {lostLeadCount}</Text>
            </View>
            {!!customer.convertedFromLeadAt && (
              <View className="px-3 py-2 rounded-full bg-violet-100 dark:bg-violet-900 mb-2">
                <Text className="text-xs font-semibold text-violet-700 dark:text-violet-200">Converted Lead</Text>
              </View>
            )}
          </View>
          <Text className="text-sm text-gray-600 dark:text-gray-300">
            Last CRM activity:{' '}
            <Text className="font-semibold text-gray-900 dark:text-white">
              {latestActivity ? new Date(latestActivity).toLocaleString() : 'No activity yet'}
            </Text>
          </Text>
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Contact Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Full Name</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.name}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Email Address</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.email}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Phone Number</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.phoneNumber}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Role</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.role}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Preferred Payment Method</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {customer.preferredPaymentMethod || 'Not provided'}
              {customer.preferredPaymentBank ? ` (${customer.preferredPaymentBank})` : ''}
            </Text>
          </View>
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Address Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Street Address</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {customer.address || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">City</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.city || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">District</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {customer.district || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">State</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.state || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Country</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {customer.country || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Pin Code</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {customer.pinCode || 'Not provided'}
            </Text>
          </View>
        </View>
        {customer.identity && (
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Identity</Text>
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Aadhar Number</Text>
              <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.identity.aadharNumber}</Text>
            </View>
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">PAN Card Number</Text>
              <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{customer.identity.panCardNumber}</Text>
            </View>
          </View>
        )}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Sales</Text>
          {customer.sales.length > 0 ? (
            customer.sales.map(sale => (
              <View key={sale.id} className="bg-gray-50 dark:bg-gray-800 p-3 my-2 rounded-lg">
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Sale ID</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{sale.id}</Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Total Price</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">₹{sale.totalPrice}</Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Payment Method</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{sale.paymentMethod}</Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Quantity</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{sale.quantity}</Text>
              </View>
            ))
          ) : (
            <Text className="text-gray-600 dark:text-gray-400">No sales recorded</Text>
          )}
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-8">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Leads</Text>
          {customer.leads.length > 0 ? (
            customer.leads.map(lead => (
              <Pressable
                key={lead.id}
                onPress={() => router.push(`/(tabs)/sales/leads/LeadProfile?id=${lead.id}` as any)}
                className="bg-gray-50 dark:bg-gray-800 p-3 my-2 rounded-lg"
              >
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Lead ID</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{lead.id}</Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Product</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
                  {lead.brand} {lead.model}
                </Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Status</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{formatLabel(lead.pipelineStage || lead.status)}</Text>
                {!!lead.leadSource && (
                  <>
                    <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Lead Source</Text>
                    <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{formatLabel(lead.leadSource)}</Text>
                  </>
                )}
                {!!lead.nextFollowUp && (
                  <>
                    <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Next Follow-up</Text>
                    <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
                      {new Date(lead.nextFollowUp).toLocaleString()}
                    </Text>
                  </>
                )}
                <View className="flex-row justify-end mt-2">
                  <FontAwesome name="chevron-right" size={14} color={isDark ? '#9CA3AF' : '#6B7280'} />
                </View>
              </Pressable>
            ))
          ) : (
            <Text className="text-gray-600 dark:text-gray-400">No leads recorded</Text>
          )}
        </View>
        <View className="flex-column gap-4 mx-4 mb-8">
          <Button
            title="Edit Customer"
            icon="pencil"
            variant="primary"
            size="small"
            onPress={() => router.push(`/(tabs)/sales/customers/EditCustomer?id=${id}`)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
