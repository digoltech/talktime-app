import { useState, useEffect } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, TextInput, FlatList, Pressable, Modal } from 'react-native';

import type { Customer } from '@/types/customer.types';

import { notifyError } from '@/lib/toast';
import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

import { useEventCallback } from '../../hooks/useEventCallback';

interface CustomerSelectorProps {
  isDark: boolean;
  selectedCustomerId: string;
  onSelect: (customerId: string) => void;
}

/* --- Small helper to colorize roles consistently --- */
const roleStyles = (role?: Customer['role']) => {
  const isDealer = role === 'DEALER';
  return {
    pillBg: isDealer ? 'bg-purple-100' : 'bg-orange-100',
    pillBorder: isDealer ? 'border-purple-300' : 'border-orange-300',
    pillText: isDealer ? 'text-gray-800 dark:text-gray-900' : 'text-gray-800 dark:text-gray-900',
  };
};

const RoleBadge = ({ role }: { role?: Customer['role'] }) => {
  const s = roleStyles(role);
  if (!role) return null;
  return (
    <View className={`px-2 py-0.5 rounded-full border ${s.pillBg} ${s.pillBorder}`}>
      <Text className={`text-[11px] font-bold ${s.pillText}`}>{role}</Text>
    </View>
  );
};

export const CustomerSelector = ({ isDark, onSelect, selectedCustomerId }: CustomerSelectorProps) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { accessToken } = useAuth();

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 400,
    minLength: 2,
    onDebouncedChange: setSearch,
  });

  const fetchCustomers = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await api.get('/customers', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit: 20, page: 1, search: search || undefined },
      });
      setCustomers(response.data?.data || response.data?.customers || []);
    } catch (error: any) {
      const mapped = mapApiError(error, { action: 'Load customers' });
      setErrorMessage(mapped.message);
      notifyError(error, { fallbackMessage: 'Failed to load customers', title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomersEvent = useEventCallback((...args: Parameters<typeof fetchCustomers>) => fetchCustomers(...args));
  useEffect(() => {
    return scheduleAfterRender(() => {
      if (modalVisible && accessToken) {
        fetchCustomersEvent();
      }
    });
  }, [modalVisible, accessToken, search, fetchCustomersEvent]);

  const selectedCustomer = customers.find(c => c.id.toString() === selectedCustomerId);

  // What to show in the collapsed field
  const selectedDisplay = selectedCustomer
    ? `${selectedCustomer.name} (${selectedCustomer.phoneNumber})`
    : selectedCustomerId
      ? `Selected #${selectedCustomerId}` // fallback if not in current page
      : 'Select Customer';

  return (
    <View>
      {/* Collapsed selector field */}
      <Pressable
        className="border border-gray-300 dark:border-gray-600 rounded-xl p-4 bg-gray-50 dark:bg-gray-800 flex-row items-center justify-between"
        onPress={() => setModalVisible(true)}
      >
        <Text
          className={`text-base flex-1 ${
            selectedCustomerId ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'
          }`}
          numberOfLines={1}
        >
          {selectedDisplay}
        </Text>

        {/* Role badge shown when a selected customer is known */}
        {selectedCustomer ? (
          <View className="ml-3">
            <RoleBadge role={selectedCustomer.role} />
          </View>
        ) : null}
      </Pressable>

      {/* Modal list */}
      <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 h-3/4">
            {/* Header */}
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-semibold text-gray-900 dark:text-white">Select Customer</Text>
              <Pressable onPress={() => setModalVisible(false)} accessibilityLabel="Close">
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            {/* Search */}
            <TextInput
              className="border border-gray-300 dark:border-gray-600 rounded-xl p-3 mb-4 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Search by name or phone..."
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              value={searchInput}
              onChangeText={handleSearchInput}
              autoCorrect={false}
              autoCapitalize="none"
            />

            {/* List */}
            {loading && !customers.length ? (
              <ListSkeleton rows={4} showSearch={false} />
            ) : errorMessage && !customers.length ? (
              <EmptyStateCard
                actionLabel="Retry"
                description={errorMessage}
                icon="alert-circle"
                iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
                iconColor="#D93025"
                onAction={() => void fetchCustomers()}
                title="Could not load customers"
              />
            ) : (
              <FlatList
                data={customers}
                keyExtractor={item => item.id.toString()}
                refreshing={loading}
                onRefresh={fetchCustomers}
                ListEmptyComponent={
                  <EmptyStateCard
                    actionLabel={search ? 'Clear search' : undefined}
                    description={search ? 'No customers match your search.' : 'No customers found yet.'}
                    icon="users"
                    onAction={search ? () => resetSearch('') : undefined}
                    title="No customers found"
                  />
                }
                renderItem={({ item }) => {
                  const isSelected = item.id.toString() === selectedCustomerId;
                  return (
                    <Pressable
                      className={`p-4 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between ${
                        isSelected ? 'bg-emerald-50/60 dark:bg-emerald-900/10' : ''
                      }`}
                      onPress={() => {
                        onSelect(item.id.toString());
                        setModalVisible(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      {/* Left: name + phone + role inline on small line */}
                      <View className="flex-1 pr-3">
                        <Text className="text-base font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                          {item.name}
                        </Text>
                        <View className="flex-row items-center mt-1">
                          <Text className="text-sm text-gray-500 dark:text-gray-400 mr-2" numberOfLines={1}>
                            {item.phoneNumber}
                          </Text>
                          <RoleBadge role={item.role} />
                        </View>
                      </View>

                      {/* Right: selected check */}
                      {isSelected ? (
                        <View className="px-2.5 h-7 rounded-full bg-emerald-600 items-center justify-center flex-row">
                          <Text className="text-white text-xs font-bold mr-1">✓</Text>
                          <Text className="text-white text-[11px] font-semibold">Selected</Text>
                        </View>
                      ) : (
                        <FontAwesome name="chevron-right" size={14} color={isDark ? '#9CA3AF' : '#9CA3AF'} />
                      )}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};
