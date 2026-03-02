import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, TextInput, FlatList, Pressable } from 'react-native';
import { notifyError, notifySuccess } from '@/lib/toast';
import type { User } from '@/types/user.types';

import api from '@/services/users.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { AdminExportModal } from '@/components/common/AdminExportModal';

const DeactivatedUsers = () => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const { accessToken, role, storeId } = useAuth();
  const isStoreManager = role === 'STORE_MANAGER';
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setSearch(value);
      setPage(1);
    },
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users/deactivated', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit: 10, page, search },
      });
      setUsers(res.data.users);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err) {
      notifyError('Failed to fetch deactivated users', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isStoreManager) {
      router.replace(storeId ? `/(tabs)/stores/StoreUsers?id=${storeId}` : '/(tabs)/stores');
      return;
    }

    if (accessToken) {
      fetchUsers();
    }
  }, [accessToken, page, search, isStoreManager, storeId]);

  if (isStoreManager) {
    return <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" />;
  }

  const handleRestore = async (userId: number) => {
    try {
      await api.put(
        `/users/reactivate/${userId}`,
        {},
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      notifySuccess('Success', 'User restored');
      fetchUsers();
    } catch (err) {
      notifyError('Failed to restore user', { title: 'Error' });
    }
  };

  const renderItem = ({ item }: { item: User }) => (
    <Pressable
      onPress={() => router.push(`/(tabs)/users/UserProfile?id=${item.id}`)}
      className={`px-5 py-4 mx-3 mb-3 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 ${
        isDark ? 'bg-gray-900' : 'bg-white'
      }`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <View className="flex-row items-center">
            <View className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center mr-3">
              <FontAwesome name="user-times" size={16} color="#EF4444" />
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-gray-900 dark:text-white">
                {item.id} - {item.name}
              </Text>
              <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">{item.email}</Text>
            </View>
          </View>
          <View className="flex-row items-center mt-2">
            <FontAwesome name="phone" size={12} color="#6B7280" />
            <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">{item.phoneNumber}</Text>
          </View>
          <View className="flex-row items-center mt-1">
            <FontAwesome name="building" size={12} color="#6B7280" />
            <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">
              {item.storeName || (item.storeId ? `Store ID: ${item.storeId}` : 'Not assigned')}
            </Text>
          </View>
          <View className="flex-row items-center mt-1">
            <View
              className={`px-2 py-1 rounded-full ${
                item.role === 'ADMIN' ? 'bg-blue-100 dark:bg-blue-900' : 'bg-green-100 dark:bg-green-900'
              }`}
            >
              <Text
                className={`text-xs font-medium ${
                  item.role === 'ADMIN' ? 'text-blue-800 dark:text-blue-200' : 'text-green-800 dark:text-green-200'
                }`}
              >
                {item.role}
              </Text>
            </View>
          </View>
        </View>
        <Pressable onPress={() => handleRestore(item.id)} className="bg-green-600 px-4 py-2 rounded-lg">
          <Text className="text-white text-sm font-medium">Restore</Text>
        </Pressable>
      </View>
    </Pressable>
  );

  const renderHeader = () => (
    <View className="px-4 mb-8">
      <Text className="text-gray-500 dark:text-gray-400 text-base text-center mb-4">
        View and manage inactive team members
      </Text>
      <View className="bg-gray-50 dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-4">
        <View className="relative">
          <FontAwesome name="search" size={16} color="#6B7280" className="absolute left-3 top-3 z-10" />
          <TextInput
            placeholder="Search by name, email, or phone..."
            value={searchInput}
            onChangeText={text => (text ? handleSearchInput(text) : resetSearch())}
            className="w-full pl-10 pr-10 py-3 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-950"
            placeholderTextColor="#9CA3AF"
          />
          {searchInput.length > 0 && (
            <Pressable onPress={() => resetSearch()} className="absolute right-3 top-3">
              <FontAwesome name="times" size={16} color="#6B7280" />
            </Pressable>
          )}
        </View>
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export All Users"
            endpoint="/users/export"
            filters={{
              ...(search ? { search } : {}),
            }}
            title="Export Users"
          />
        </View>
      </View>
    </View>
  );

  const renderFooter = () => (
    <View className="px-6 pb-6">
      {!loading && users.length > 0 && (
        <View className="flex-row justify-between items-center mx-0 mb-6">
          <Pressable
            onPress={() => setPage(prev => Math.max(prev - 1, 1))}
            disabled={page === 1}
            className={`px-4 py-2 rounded-xl flex-row items-center ${
              page === 1 ? 'bg-gray-300 dark:bg-gray-700' : 'bg-secondary'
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
              page === totalPages ? 'bg-gray-300 dark:bg-gray-700' : 'bg-secondary'
            } disabled:opacity-50`}
          >
            <Text className="text-white mr-2 font-medium">Next</Text>
            <FontAwesome name="chevron-right" size={14} color="#FFFFFF" />
          </Pressable>
        </View>
      )}
      <Button
        title="Check Active User"
        icon="user-plus"
        onPress={() => router.push('/(tabs)/users')}
        variant="primary"
        size="small"
      />
    </View>
  );

  const renderEmptyList = () => (
    <View className="p-8 items-center">
      <FontAwesome name="users" size={48} color="#9CA3AF" />
      <Text className="text-gray-500 dark:text-gray-400 mt-3 text-center font-medium">
        {search ? 'No deactivated users found matching your criteria' : 'No deactivated users found'}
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
        data={users}
        keyExtractor={item => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmptyList}
        refreshing={loading}
        onRefresh={fetchUsers}
      />
    </SafeAreaView>
  );
};

export default DeactivatedUsers;
