import { useColorScheme } from 'nativewind';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, TextInput, FlatList, Pressable } from 'react-native';
import { notifyError } from '@/lib/toast';
import type { User } from '@/types/user.types';
import type { Store } from '@/types/store.types';

import api from '@/services/stores.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const StoreUsers = () => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken, role, storeId } = useAuth();
  const effectiveStoreId = role === 'STORE_MANAGER' && storeId ? storeId : (id as string);
  const [users, setUsers] = useState<User[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setSearch(value);
      setPage(1);
    },
  });

  const roleStyles = {
    ADMIN: {
      container: 'bg-blue-100 dark:bg-blue-900',
      text: 'text-blue-800 dark:text-blue-200',
    },
    EMPLOYEE: {
      container: 'bg-green-100 dark:bg-green-900',
      text: 'text-green-800 dark:text-green-200',
    },
    STORE_MANAGER: {
      container: 'bg-yellow-100 dark:bg-yellow-900',
      text: 'text-yellow-800 dark:text-yellow-200',
    },
  };

  const fetchStore = async () => {
    try {
      const res = await api.get(`/stores/${effectiveStoreId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setStore(res.data.data);
    } catch (err) {
      notifyError('Failed to fetch store details', { title: 'Error' });
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/users/store/${effectiveStoreId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit: 10, page, search },
      });
      setUsers(res.data.users);
      setTotalPages(res.data.pagination?.totalPages ?? 1);
    } catch (err) {
      notifyError('Failed to fetch store users', { title: 'Error' });
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (effectiveStoreId && accessToken) {
      fetchStore();
      fetchUsers();
    }
  }, [effectiveStoreId, accessToken, page, search]);

  const renderItem = ({ item }: { item: User }) => (
    <Pressable
      onPress={() => router.push(`/(tabs)/users/UserProfile?id=${item.id}`)}
      className={`px-6 py-5 mx-3 mb-4 rounded-xl shadow-md border border-gray-100 dark:border-gray-800 ${
        isDark ? 'bg-gray-900' : 'bg-white'
      } active:opacity-80 transition-opacity`}
      accessibilityLabel={`View profile of ${item.name}`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <View className="flex-row items-center">
            <View className="w-12 h-12 rounded-2xl bg-primary/90 items-center justify-center mr-4">
              <Text className="text-white font-bold text-lg">{item.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">{item.name}</Text>
              <Text className="text-base text-gray-500 dark:text-gray-400 mt-1">{item.email}</Text>
            </View>
          </View>
          <View className="flex-row items-center mt-2">
            <FontAwesome name="phone" size={14} color="#6B7280" />
            <Text className="text-base text-gray-500 dark:text-gray-400 ml-1">{item.phoneNumber}</Text>
          </View>
          <View className="flex-row items-center mt-2">
            <View
              className={`px-3 py-1 rounded-full ${
                roleStyles[item.role as keyof typeof roleStyles]?.container || 'bg-gray-100 dark:bg-gray-800'
              }`}
            >
              <Text
                className={`text-sm font-medium ${
                  roleStyles[item.role as keyof typeof roleStyles]?.text || 'text-gray-800 dark:text-gray-200'
                }`}
              >
                {item.role.replace('_', ' ')}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );

  const renderHeader = () => (
    <View className="px-4 pb-4 bg-gradient-to-b from-primary/20 to-transparent">
      <Text className="text-lg text-gray-500 dark:text-gray-400 text-center mb-4">
        {store ? `Users assigned to ${store.name} (ID: ${store.id})` : 'View users assigned to this store'}
      </Text>
      <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
        <View className="relative">
          <TextInput
            placeholder="Search by name, email, or phone..."
            value={searchInput}
            onChangeText={text => (text ? handleSearchInput(text) : resetSearch())}
            className="w-full px-4 py-4 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800 text-base"
            placeholderTextColor="#9CA3CF"
            accessibilityLabel="Search users"
          />
          {searchInput.length > 0 && (
            <Pressable
              onPress={() => resetSearch()}
              className="absolute right-4 top-4"
              accessibilityLabel="Clear search"
            >
              <FontAwesome name="times" size={18} color="#6B7280" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  const renderFooter = () => (
    <View className="px-6 pb-6">
      {!loading && users.length > 0 && (
        <View className="flex-row justify-between items-center mx-0 mb-6">
          <Button
            title="Previous"
            icon="chevron-left"
            onPress={() => setPage(prev => Math.max(prev - 1, 1))}
            disabled={page === 1}
            variant={page === 1 ? 'disabled' : 'primary'}
            size="extra-small"
          />
          <View className="bg-gray-50 dark:bg-gray-900 px-6 py-2 rounded-xl border border-gray-100 dark:border-gray-800">
            <Text className="text-base text-gray-900 dark:text-white font-bold">
              Page {page} of {totalPages}
            </Text>
          </View>
          <Button
            title="Next"
            icon="chevron-right"
            onPress={() => setPage(prev => Math.min(prev + 1, totalPages))}
            disabled={page === totalPages}
            variant={page === totalPages ? 'disabled' : 'primary'}
            size="extra-small"
          />
        </View>
      )}
    </View>
  );

  const renderEmptyList = () => (
    <View className="p-8 items-center">
      <FontAwesome name="users" size={64} color="#9CA3AF" />
      <Text className="text-lg text-gray-500 dark:text-gray-400 mt-4 text-center font-medium">
        {search ? 'No users found matching your criteria' : 'No users assigned to this store'}
      </Text>
      {search ? (
        <Button title="Clear Search" onPress={() => resetSearch()} variant="primary" size="small" />
      ) : (
        <Button
          title="Add User"
          icon="user-plus"
          onPress={() => router.push('/(tabs)/users/AddUser')}
          variant="secondary"
          size="small"
        />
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

export default StoreUsers;
