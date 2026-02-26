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
              <View key={lead.id} className="bg-gray-50 dark:bg-gray-800 p-3 my-2 rounded-lg">
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Lead ID</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{lead.id}</Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Product</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
                  {lead.brand} {lead.model}
                </Text>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2">Status</Text>
                <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{lead.status}</Text>
              </View>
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
