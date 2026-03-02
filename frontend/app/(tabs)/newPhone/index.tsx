import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyError } from '@/lib/toast';
import api from '@/services/newPhone.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { NewPhone } from '@/types/newPhone.types';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { PaginationControls } from '@/components/common/PaginationControls';

interface FilterState {
  brand: string;
  model: string;
  search: string;
  storeId: string;
  baseRam: string;
  baseColor: string;
  baseStorage: string;
  availability: string;
  [key: string]: string;
}

const filterConfig = [
  { key: 'brand', label: 'Brand', type: 'brand' as const },
  { key: 'model', label: 'Model', type: 'text' as const },
  { key: 'baseColor', label: 'Base Color', type: 'text' as const },
  { key: 'storeId', label: 'Store', type: 'store' as const },
  { key: 'availability', label: 'Availability', type: 'availability' as const },
  { key: 'baseRam', label: 'Base RAM', type: 'text' as const },
  { key: 'baseStorage', label: 'Base Storage', type: 'text' as const },
];

export default function NewPhoneIndex() {
  const [phones, setPhones] = useState<NewPhone[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<FilterState>({
    availability: '',
    baseColor: '',
    baseRam: '',
    baseStorage: '',
    brand: '',
    model: '',
    search: '',
    storeId: '',
  });
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const isAdmin = role === 'ADMIN';
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setFilters(prev => ({ ...prev, search: value }));
      setPage(1);
    },
  });

  const fetchPhones = async (resetPage: boolean = false) => {
    try {
      setLoading(true);
      const currentPage = resetPage ? 1 : page;
      const queryParams = new URLSearchParams({
        limit: '15',
        page: currentPage.toString(),
        ...(filters.search && { search: filters.search }),
        ...(filters.brand && { brand: filters.brand }),
        ...(filters.model && { model: filters.model }),
        ...(filters.baseColor && { baseColor: filters.baseColor }),
        ...(filters.storeId && { storeId: filters.storeId }),
        ...(filters.availability && { availability: filters.availability }),
        ...(filters.baseRam && { baseRam: filters.baseRam }),
        ...(filters.baseStorage && { baseStorage: filters.baseStorage }),
      });

      const response = await api.get(`/newPhones?${queryParams}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      setPhones(response.data.newPhones);
      setTotalPages(response.data.totalPages);
      if (resetPage) setPage(1);
    } catch (error: any) {
      notifyError('Failed to load phone inventory.', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPhones();
  }, [page, filters]);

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
      availability: '',
      baseColor: '',
      baseRam: '',
      baseStorage: '',
      brand: '',
      model: '',
      search: '',
      storeId: '',
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  const handleViewPhone = (item: NewPhone) => {
    router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${item.id}`);
  };

  const renderPhoneItemContent = (item: NewPhone) => (
    <View className="flex-row items-center">
      {item.basePhoto ? (
        <Image source={{ uri: item.basePhoto }} className="w-20 h-24 rounded-lg mr-6" />
      ) : (
        <View className="w-20 h-20 rounded-lg bg-blue-100 dark:bg-blue-900 items-center justify-center ml-4">
          <FontAwesome name="mobile" size={24} color="#8b5cf6" />
        </View>
      )}
      <View className="flex-1">
        <Text className="text-lg font-extrabold text-gray-900 dark:text-white mb-1">
          {item.brand} {item.model}
        </Text>
        <Text className="text-base font-extrabold text-gray-900 dark:text-white mb-1">
          ₹ {item.basePrice.toFixed(2)}
        </Text>
        <Text className="text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
          {item.baseRam} RAM, {item.baseStorage} Storage, {item.baseColor}
        </Text>
        <Text className="text-sm font-semibold text-gray-600 dark:text-gray-300">
          {item.store.name} (ID: {item.store.id}) | Stock: {item.totalStock}
          {item.totalStock < 2 && ' (Low Stock)'}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-100 dark:bg-gray-950">
      <ItemList
        data={phones}
        renderItemContent={renderPhoneItemContent}
        keyExtractor={item => item.id.toString()}
        emptyMessage="No phones found matching the criteria."
        isDark={isDark}
        onItemPress={handleViewPhone}
        refreshing={loading}
        onRefresh={() => fetchPhones(true)}
        header={
          <>
            <View className="mx-6 mt-6 mb-6">
              <Button
                title="Add New Phone"
                icon="plus"
                variant="primary"
                size="small"
                onPress={() => router.push('/(tabs)/newPhone/AddNewPhone')}
                accessibilityLabel="Add new phone to inventory"
              />
            </View>
            <SearchBar
              search={searchInput}
              onSearchChange={handleFilterChange.bind(null, 'search')}
              placeholder="Search by brand, model, color, RAM, or storage"
              isDark={isDark}
            />
            <View className="mx-6 mb-6">
              <Button
                title="Filters"
                icon="filter"
                variant="secondary"
                size="small"
                onPress={() => setFilterModalVisible(true)}
                accessibilityLabel="Open filter options"
              />
            </View>
            {isAdmin && (
              <View className="mx-6 mb-6">
                <AdminExportModal
                  buttonLabel="Export New Phones"
                  endpoint="/newPhones/export"
                  filters={{
                    ...(filters.availability ? { availability: filters.availability } : {}),
                    ...(filters.baseColor ? { baseColor: filters.baseColor } : {}),
                    ...(filters.baseRam ? { baseRam: filters.baseRam } : {}),
                    ...(filters.baseStorage ? { baseStorage: filters.baseStorage } : {}),
                    ...(filters.brand ? { brand: filters.brand } : {}),
                    ...(filters.model ? { model: filters.model } : {}),
                    ...(filters.search ? { search: filters.search } : {}),
                    ...(filters.storeId ? { storeId: Number(filters.storeId) } : {}),
                  }}
                  title="Export New Phones"
                />
              </View>
            )}
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                availability: value => (value === 'true' ? 'In Stock' : 'Out of Stock'),
                baseRam: value => `${value} RAM`,
                baseStorage: value => `${value} Storage`,
              }}
              onFilterRemove={key => handleFilterChange(key, '')}
            />
          </>
        }
        footer={<PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />}
      />
      <FilterModal
        visible={filterModalVisible}
        filters={filters}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        clearFilters={clearFilters}
        setFilterModalVisible={setFilterModalVisible}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}
