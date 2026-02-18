import { useRouter } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { debounce } from 'lodash';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { OldPhone } from '@/types/oldPhone.types';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { PaginationControls } from '@/components/common/PaginationControls';

interface FilterState {
  brand: string;
  model: string;
  search: string;
  storeId: string;
  color: string;
  storage: string;
  ram: string;
  purchaseStatus: string;
  isPurchased: string;
  condition: string;
  [key: string]: string;
  isActive: string;
}

const filterConfig = [
  { key: 'brand', label: 'Brand', type: 'text' as const },
  { key: 'model', label: 'Model', type: 'text' as const },
  { key: 'color', label: 'Color', type: 'text' as const },
  { key: 'storeId', label: 'Store', type: 'store' as const },
  {
    key: 'purchaseStatus',
    label: 'Purchase Status',
    type: 'select' as const,
    options: [
      { label: 'Pending', value: 'PENDING' },
      { label: 'Approved', value: 'APPROVED' },
      { label: 'Rejected', value: 'REJECTED' },
    ],
  },
  {
    key: 'isPurchased',
    label: 'Purchased',
    type: 'select' as const,
    options: [
      { label: 'Yes', value: 'true' },
      { label: 'No', value: 'false' },
    ],
  },
  { key: 'ram', label: 'RAM', type: 'text' as const },
  { key: 'storage', label: 'Storage', type: 'text' as const },
  { key: 'condition', label: 'Condition', type: 'text' as const },
  {
    key: 'isActive',
    label: 'Active Status',
    type: 'select' as const,
    options: [
      { label: 'Active', value: 'true' },
      { label: 'Inactive', value: 'false' },
    ],
  },
];

export default function OldPhoneIndex() {
  const [phones, setPhones] = useState<OldPhone[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<FilterState>({
    brand: '',
    model: '',
    search: '',
    storeId: '',
    color: '',
    storage: '',
    ram: '',
    purchaseStatus: '',
    isPurchased: '',
    condition: '',
    isActive: '',
  });
  const [searchInput, setSearchInput] = useState('');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken } = useAuth();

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
        ...(filters.color && { color: filters.color }),
        ...(filters.storeId && { storeId: filters.storeId }),
        ...(filters.purchaseStatus && { purchaseStatus: filters.purchaseStatus }),
        ...(filters.isPurchased && { isPurchased: filters.isPurchased }),
        ...(filters.ram && { ram: filters.ram }),
        ...(filters.storage && { storage: filters.storage }),
        ...(filters.condition && { condition: filters.condition }),
        ...(filters.isActive && { isActive: filters.isActive }),
      });

      const response = await api.get(`/oldPhones?${queryParams}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      setPhones(response.data.oldPhones);
      setTotalPages(response.data.totalPages);
      if (resetPage) setPage(1);
    } catch (error: any) {
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to load old phone inventory.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPhones();
  }, [page, filters]);

  const debouncedSearch = useCallback(
    debounce((text: string) => {
      setFilters(prev => ({ ...prev, search: text }));
    }, 1000),
    [],
  );

  const handleFilterChange = useCallback(
    (key: keyof FilterState, value: string) => {
      if (key === 'search') {
        setSearchInput(value);
        debouncedSearch(value);
      } else {
        setFilters(prev => ({ ...prev, [key]: value }));
      }
    },
    [debouncedSearch],
  );

  const clearFilters = () => {
    setFilters({
      brand: '',
      model: '',
      search: '',
      storeId: '',
      color: '',
      storage: '',
      ram: '',
      purchaseStatus: '',
      isPurchased: '',
      condition: '',
      isActive: '',
    });
    setSearchInput('');
    setFilterModalVisible(false);
  };

  const handleViewPhone = (item: OldPhone) => {
    router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${item.id}`);
  };

  const renderPhoneItemContent = (item: OldPhone) => {
    const isPending =
      item.finalPurchasePrice === null ||
      Number(item.finalPurchasePrice) === 0 ||
      Number.isNaN(Number(item.finalPurchasePrice));

    const priceText = isPending
      ? 'Price Pending'
      : `₹ ${Number(item.finalPurchasePrice).toLocaleString('en-IN', {
          maximumFractionDigits: 2,
          minimumFractionDigits: 0,
        })}`;

    const badgeCls = isPending ? 'bg-yellow-100 dark:bg-yellow-900/30' : 'bg-emerald-100 dark:bg-emerald-900/30';

    const badgeTextCls = isPending ? 'text-yellow-800 dark:text-yellow-200' : 'text-emerald-800 dark:text-emerald-200';

    return (
      <View className="flex-row items-center">
        <View className="w-20 h-20 rounded-lg bg-blue-100 dark:bg-blue-900 items-center justify-center ml-4">
          <FontAwesome name="mobile" size={24} color="#8b5cf6" />
        </View>

        <View className="flex-1 ml-6">
          {/* Title */}
          <Text className="text-lg font-extrabold text-gray-900 dark:text-white mb-1">
            {item.brand} {item.model}
          </Text>

          {/* Highlighted Price/Pending Badge */}
          <View className={`self-start px-3 py-1 rounded-full ${badgeCls} mb-1`}>
            <Text className={`text-sm font-bold ${badgeTextCls}`}>{priceText}</Text>
          </View>

          {/* Specs */}
          <Text className="text-sm font-semibold text-gray-600 dark:text-gray-300">
            {item.ram} RAM, {item.storage} Storage
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList
        data={phones}
        renderItemContent={renderPhoneItemContent}
        keyExtractor={item => item.id.toString()}
        emptyMessage="No old phones found matching the criteria."
        isDark={isDark}
        onItemPress={handleViewPhone}
        refreshing={loading}
        onRefresh={() => fetchPhones(true)}
        header={
          <>
            <View className="mx-6 mb-6">
              <Button
                title="Add Old Phone"
                icon="plus"
                variant="primary"
                size="small"
                onPress={() => router.push('/(tabs)/oldPhone/AddOldPhone')}
                accessibilityLabel="Add old phone to inventory"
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
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                isPurchased: value => (value === 'true' ? 'Purchased' : 'Not Purchased'),
                purchaseStatus: value => value,
                ram: value => `${value} RAM`,
                storage: value => `${value} Storage`,
                isActive: value => (value === 'true' ? 'Active' : 'Inactive'),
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
      <Toast />
    </SafeAreaView>
  );
}
