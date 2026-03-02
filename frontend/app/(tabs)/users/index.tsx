import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError } from '@/lib/toast';
import api from '@/services/users.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { User } from '@/types/user.types';
import { Store } from '@/types/store.types';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { IndexActionBar, getAnalysisRoute } from '@/components/common/IndexActionBar';
import { PaginationControls } from '@/components/common/PaginationControls';

interface FilterState {
  role: string;
  search: string;
  storeId: string | null;
  [key: string]: string | null;
}

const filterConfig = [
  {
    key: 'role',
    label: 'Role',
    options: [
      { label: 'Admin', value: 'ADMIN' },
      { label: 'Employee', value: 'EMPLOYEE' },
      { label: 'Store Manager', value: 'STORE_MANAGER' },
    ],
    type: 'role' as const,
  },
  { key: 'storeId', label: 'Store', type: 'store' as const },
];

export default function UserIndex() {
  const [users, setUsers] = useState<User[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<FilterState>({
    role: '',
    search: '',
    storeId: null,
  });
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { accessToken, role, storeId } = useAuth();
  const isStoreManager = role === 'STORE_MANAGER';
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setFilters(prev => ({ ...prev, search: value }));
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

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          limit: 15,
          page,
          role: filters.role || null,
          search: filters.search || null,
          storeId: filters.storeId || null,
        },
      });
      setUsers(res.data.users);
      setTotalPages(res.data.pagination.totalPages);
      if (res.data.stores) setStores(res.data.stores);
    } catch (err) {
      notifyError('Failed to load users', { title: 'Error' });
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
  }, [accessToken, page, filters, isStoreManager, storeId]);

  if (isStoreManager) {
    return <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" />;
  }

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    if (key === 'search') {
      if (!value) {
        resetSearch();
        return;
      }
      handleSearchInput(value);
      return;
    }

    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      role: '',
      search: '',
      storeId: null,
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  const renderUserItemContent = (item: User) => (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center flex-1">
        <View className="w-12 h-12 rounded-full bg-primary/80 items-center justify-center mr-4">
          <Text className="text-white font-bold text-lg">{item.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.name}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{item.email}</Text>
          <View className="flex-row items-center mt-1">
            <FontAwesome name="phone" size={10} color="#6B7280" />
            <Text className="text-xs text-gray-500 dark:text-gray-400 ml-1">{item.phoneNumber}</Text>
          </View>
        </View>
      </View>
      <View className="items-end">
        <View className={`px-2 py-1 rounded ${roleStyles[item.role].container}`}>
          <Text className={`text-xs font-medium ${roleStyles[item.role].text}`}>{item.role.replace('_', ' ')}</Text>
        </View>
        {item.storeName && (
          <View className="flex-row items-center mt-1">
            <FontAwesome name="building" size={10} color="#6B7280" />
            <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">{item.storeName}</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList
        data={users}
        renderItemContent={renderUserItemContent}
        keyExtractor={item => item.id.toString()}
        emptyMessage={
          filters.search || filters.role || filters.storeId ? 'No users found matching your criteria' : 'No users found'
        }
        header={
          <View className="px-4 pb-4 bg-gradient-to-b from-primary/20 to-transparent">
            <IndexActionBar
              addAction={{
                title: 'Add',
                icon: 'user-plus',
                disabled: role === 'EMPLOYEE',
                onPress: () => {
                  if (role !== 'EMPLOYEE') {
                    router.push('/(tabs)/users/AddUser');
                  }
                },
              }}
              analysisAction={{
                title: 'Analysis',
                icon: 'line-chart',
                onPress: () => router.push(getAnalysisRoute(role, 'general') as any),
              }}
              exportAction={{
                buttonLabel: 'Export',
                endpoint: '/users/export',
                filters: {
                  ...(filters.role ? { role: filters.role } : {}),
                  ...(filters.search ? { search: filters.search } : {}),
                  ...(filters.storeId ? { storeId: Number(filters.storeId) } : {}),
                },
                title: 'Export Users',
              }}
            />
            <SearchBar
              search={searchInput}
              onSearchChange={text => handleFilterChange('search', text)}
              placeholder="Search by name, email, or phone..."
              isDark={isDark}
            />
            <Button
              title="Filters"
              icon="filter"
              variant="secondary"
              size="small"
              onPress={() => setFilterModalVisible(true)}
              accessibilityLabel="Open filter options"
              style={{ marginVertical: 4, marginHorizontal: 2 }}
            />
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                role: value => value || 'All Roles',
                storeId: value => stores.find(store => store.id === value)?.name || 'Unknown',
              }}
              onFilterRemove={key => handleFilterChange(key, '')}
            />
          </View>
        }
        footer={
          <>
            <PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />
            <View className="px-6 pb-6">
              <Button
                title="View Deactivated Users"
                icon="user-times"
                onPress={() => router.push('/(tabs)/users/DeactivatedUsers')}
                variant="secondary"
                size="small"
              />
            </View>
          </>
        }
        refreshing={loading}
        onRefresh={fetchUsers}
        isDark={isDark}
        onItemPress={item => router.push(`/(tabs)/users/UserProfile?id=${item.id}`)}
      />
      <FilterModal
        visible={filterModalVisible}
        filters={Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, value === null ? '' : value]))}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        setFilterModalVisible={setFilterModalVisible}
        clearFilters={clearFilters}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}
