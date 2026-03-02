import { useRouter } from 'expo-router';
import { View, Text } from 'react-native';
import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyError } from '@/lib/toast';
import api from '@/services/stores.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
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
  city: string;
  state: string;
  search: string;
  [key: string]: string;
}

const filterConfig = [
  { key: 'city', label: 'City', type: 'text' as const },
  { key: 'state', label: 'State', type: 'text' as const },
];

export default function StoresIndex() {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<FilterState>({
    city: '',
    search: '',
    state: '',
  });
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { accessToken, role, storeId } = useAuth();
  const isAdmin = role === 'ADMIN';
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

  const fetchStores = async () => {
    setLoading(true);
    try {
      if (isStoreManager) {
        if (!storeId) {
          setStores([]);
          setTotalPages(1);
          return;
        }

        const res = await api.get(`/stores/${storeId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const assignedStore = res.data.data;
        setStores(assignedStore ? [assignedStore] : []);
        setTotalPages(1);
        return;
      }

      const res = await api.get('/stores', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          city: filters.city || null,
          limit: 10,
          page,
          search: filters.search || null,
          state: filters.state || null,
        },
      });
      setStores(res.data.data ?? []);
      setTotalPages(res.data.pagination?.totalPages ?? 1);
    } catch (err) {
      notifyError('Failed to load stores', { title: 'Error' });
      setStores([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchStores();
    }
  }, [accessToken, page, filters, isStoreManager, storeId]);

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
      city: '',
      search: '',
      state: '',
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  const renderStoreItemContent = (item: Store) => (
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
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 ">
      <ItemList
        data={stores}
        renderItemContent={renderStoreItemContent}
        keyExtractor={item => item.id}
        emptyMessage={
          filters.search || filters.city || filters.state ? 'No stores found matching your criteria' : 'No stores found'
        }
        header={
          <>
            <IndexActionBar
              addAction={{
                title: 'Add',
                icon: 'building',
                disabled: !isAdmin,
                onPress: () => {
                  if (isAdmin) {
                    router.push('/(tabs)/stores/AddStore');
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
                endpoint: '/stores/export',
                filters: {
                  ...(filters.city ? { city: filters.city } : {}),
                  ...(filters.search ? { search: filters.search } : {}),
                  ...(filters.state ? { state: filters.state } : {}),
                },
                title: 'Export Stores',
              }}
            />
            {role === 'ADMIN' && (
              <Button
                title="Check All Users"
                icon="users"
                onPress={() => router.push('/(tabs)/users' as any)}
                variant="secondary"
                size="small"
                style={{ marginBottom: 12, marginHorizontal: 8, paddingHorizontal: 12 }}
              />
            )}
            {!isStoreManager && (
              <SearchBar
                search={searchInput}
                onSearchChange={text => handleFilterChange('search', text)}
                placeholder="Search by name, address, or city..."
                isDark={isDark}
              />
            )}
            {!isStoreManager && (
              <Button
                title="Filters"
                icon="filter"
                variant="secondary"
                size="small"
                onPress={() => setFilterModalVisible(true)}
                accessibilityLabel="Open filter options"
                style={{ marginBottom: 24, marginHorizontal: 24 }}
              />
            )}
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              onFilterRemove={key => handleFilterChange(key as keyof FilterState, '')}
            />
          </>
        }
        footer={
          <>
            {!isStoreManager && (
              <PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />
            )}
            <View className="px-6 pb-6">
              {!isStoreManager && (
                <Button
                  title="View Deactivated Stores"
                  icon="building-o"
                  onPress={() => router.push('/(tabs)/stores/DeactivatedStores')}
                  variant="secondary"
                  size="small"
                />
              )}
            </View>
          </>
        }
        refreshing={loading}
        onRefresh={fetchStores}
        isDark={isDark}
        onItemPress={item => router.push(`/(tabs)/stores/StoreProfile?id=${item.id}`)}
      />
      {!isStoreManager && (
        <FilterModal
          visible={filterModalVisible}
          filters={filters}
          filterConfig={filterConfig}
          handleFilterChange={handleFilterChange}
          setFilterModalVisible={setFilterModalVisible}
          clearFilters={clearFilters}
          isDark={isDark}
        />
      )}
    </SafeAreaView>
  );
}
