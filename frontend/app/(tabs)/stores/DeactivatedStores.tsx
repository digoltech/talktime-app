import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, TextInput, FlatList, Pressable } from 'react-native';
import { notifyError, notifySuccess } from '@/lib/toast';
import type { Store } from '@/types/store.types';

import api from '@/services/stores.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const DeactivatedStores = () => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const { accessToken } = useAuth();
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setSearch(value);
      setPage(1);
    },
  });

  const fetchDeactivatedStores = async () => {
    setLoading(true);
    try {
      const res = await api.get('/stores/deactivated', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit: 10, page, search },
      });
      setStores(res.data.data ?? []);
      setTotalPages(res.data.pagination?.totalPages ?? 1);
    } catch (err) {
      notifyError('Failed to fetch deactivated stores', { title: 'Error' });
      setStores([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (id: string) => {
    try {
      const response = await api.put(
        `/stores/reactivate/${id}`,
        {},
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      notifySuccess('Success', 'Store restored');
      fetchDeactivatedStores();
    } catch (err: any) {
      notifyError('Failed to restore store', { title: 'Error' });
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchDeactivatedStores();
    }
  }, [accessToken, page, search]);

  const renderItem = ({ item }: { item: Store }) => (
    <Pressable
      onPress={() => router.push(`/(tabs)/stores/StoreProfile?id=${item.id}`)}
      className={`px-5 py-4 mx-3 mb-3 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 ${
        isDark ? 'bg-gray-900' : 'bg-white'
      }`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <View className="w-12 h-12 rounded-full bg-gray-300 dark:bg-gradient-to-br from-blue-500 to-purple-600 items-center justify-center mr-4">
            <Text className="dark:text-white text-gray-700 font-bold text-xl">{item.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold text-gray-900 dark:text-white">
              {item.id} - {item.name}
            </Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{item.address}</Text>
            <View className="flex-row items-center mt-2">
              <FontAwesome name="map-marker" size={12} color="#6B7280" />
              <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">
                {item.city}, {item.state}
              </Text>
            </View>
          </View>
        </View>
        <Pressable onPress={() => handleRestore(item.id)} className="bg-green-600 rounded-xl px-3 py-2">
          <Text className="text-white text-sm font-medium">Restore</Text>
        </Pressable>
      </View>
    </Pressable>
  );

  const renderHeader = () => (
    <View className="px-4 py-2">
      <Text className="text-gray-500 dark:text-gray-400 text-base text-center mb-4">
        View and restore deactivated store locations
      </Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-50 dark:border-gray-800 p-4">
        <View className="relative">
          <FontAwesome name="search" size={16} color="#6B7280" className="absolute left-3 top-3 z-10" />
          <TextInput
            placeholder="Search by name, address, or city..."
            value={searchInput}
            onChangeText={text => (text ? handleSearchInput(text) : resetSearch())}
            className="w-full pl-10 pr-10 py-3 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800"
            placeholderTextColor="#9CA3CF"
          />
          {searchInput.length > 0 && (
            <Pressable onPress={() => resetSearch()} className="absolute right-3 top-3">
              <FontAwesome name="times" size={16} color="#6B7280" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  const renderFooter = () => (
    <View className="px-6 pb-6">
      {!loading && stores.length > 0 && (
        <View className="flex-row justify-between items-center mx-0 mb-6">
          <Pressable
            onPress={() => setPage(prev => Math.max(prev - 1, 1))}
            disabled={page === 1}
            className={`px-4 py-2 rounded-xl flex-row items-center ${
              page === 1 ? 'bg-gray-300 dark:bg-gray-700' : 'bg-primary'
            } disabled:opacity-50`}
          >
            <FontAwesome name="chevron-left" size={14} color="#FFFFFF" />
            <Text className="text-white ml-2 font-medium">Previous</Text>
          </Pressable>
          <View className="bg-white dark:bg-gray-900 px-4 py-2 rounded-xl border border-gray-100 dark:border-gray-800">
            <Text className="text-base text-gray-900 dark:text-white font-medium">
              Page {page} of {totalPages}
            </Text>
          </View>
          <Pressable
            onPress={() => setPage(prev => Math.min(prev + 1, totalPages))}
            disabled={page === totalPages}
            className={`px-4 py-2 rounded-xl flex-row items-center ${
              page === totalPages ? 'bg-gray-300 dark:bg-gray-700' : 'bg-primary'
            } disabled:opacity-50`}
          >
            <Text className="text-white mr-2 font-medium">Next</Text>
            <FontAwesome name="chevron-right" size={14} color="#FFFFFF" />
          </Pressable>
        </View>
      )}
      <Button
        title="Check Active Store"
        icon="building-o"
        onPress={() => router.push('/(tabs)/stores')}
        variant="primary"
        size="small"
      />
    </View>
  );

  const renderEmptyList = () => (
    <View className="p-8 items-center">
      <FontAwesome name="building" size={48} color="#9CA3AF" />
      <Text className="text-gray-500 dark:text-gray-400 mt-3 text-center font-medium">
        {search ? 'No deactivated stores found matching your criteria' : 'No deactivated stores found'}
      </Text>
      {search && (
        <Pressable onPress={() => resetSearch()} className="mt-3 px-4 py-2 bg-primary rounded-lg">
          <Text className="text-white text-sm font-medium">Clear Search</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <FlatList
        data={stores}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmptyList}
        refreshing={loading}
        onRefresh={fetchDeactivatedStores}
      />
    </SafeAreaView>
  );
};

export default DeactivatedStores;
