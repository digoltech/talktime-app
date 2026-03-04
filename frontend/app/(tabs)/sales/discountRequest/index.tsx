import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { Alert, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '@/services/discountRequest.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { DiscountRequest, DiscountStatus, InventoryType } from '@/types/discountRequest.types';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { PaginationControls } from '@/components/common/PaginationControls';
import { notifyError } from '@/lib/toast';
import { useDiscountRequestRouteBase } from '@/components/discountRequest/useDiscountRequestRouteBase';
interface FilterState {
  search: string;
  inventoryType: InventoryType | '';
  status: DiscountStatus | '';
  storeId: string;
  [key: string]: string | null;
}

const filterConfig = [
  {
    key: 'inventoryType',
    label: 'Inventory Type',
    options: [
      { label: 'New Phone', value: InventoryType.NEW_PHONE },
      { label: 'Old Phone', value: InventoryType.OLD_PHONE },
      { label: 'Other Inventory', value: InventoryType.OTHER_INVENTORY },
    ],
    type: 'select' as const,
  },
  {
    key: 'status',
    label: 'Status',
    options: [
      { label: 'Pending', value: DiscountStatus.PENDING },
      { label: 'Approved', value: DiscountStatus.APPROVED },
      { label: 'Rejected', value: DiscountStatus.REJECTED },
      { label: 'Modified', value: DiscountStatus.MODIFIED },
    ],
    type: 'select' as const,
  },
  { key: 'storeId', label: 'Store ID', type: 'text' as const },
];

export default function DiscountRequestIndex() {
  const [discountRequests, setDiscountRequests] = useState<DiscountRequest[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    inventoryType: '',
    status: '',
    storeId: '',
  });
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken } = useAuth();
  const { baseHref } = useDiscountRequestRouteBase();
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setFilters(prev => ({ ...prev, search: value }));
      setPage(1);
    },
  });

  const fetchDiscountRequests = async () => {
    setLoading(true);
    try {
      const response = await api.get('/discountRequests', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          page,
          limit: 15,
          search: filters.search || null,
          inventoryType: filters.inventoryType || null,
          status: filters.status || null,
          storeId: filters.storeId || null,
        },
      });
      setDiscountRequests(response.data.discountRequests);
      setTotalPages(response.data.totalPages);
    } catch (error: any) {
      if (error.response?.status === 404) {
        Alert.alert('Error', 'No discount requests found with the given filters', [{ text: 'OK' }]);
      }
      notifyError('Failed to load discount requests', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchDiscountRequests();
    }
  }, [accessToken, page, filters]);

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
      search: '',
      inventoryType: '',
      status: '',
      storeId: '',
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  const renderDiscountRequestItem = (item: DiscountRequest) => {
    const discountAmount = item.originalPrice - item.requestedPrice;
    const discountPercent = item.originalPrice ? ((discountAmount / item.originalPrice) * 100).toFixed(1) : '0';

    const statusColor =
      item.status === DiscountStatus.APPROVED
        ? 'text-emerald-600 dark:text-emerald-400'
        : item.status === DiscountStatus.REJECTED
        ? 'text-red-600 dark:text-red-400'
        : item.status === DiscountStatus.MODIFIED
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-blue-600 dark:text-blue-400';

    const borderColor = isDark ? 'border-gray-800' : 'border-gray-200';

    return (
      <View className={`rounded-2xl px-2 py-2`}>
        {/* Header Row */}
        <View className="flex-column justify-between items-center mb-2">
          <Text className="text-base font-bold text-gray-900 dark:text-white">Request #{item.id}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400">
            {new Date(item.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
        </View>

        {/* Inventory + Customer */}
        <View className="flex-row justify-between items-center mb-2">
          <View className="flex-1">
            <Text className="text-sm text-gray-700 dark:text-gray-300 font-medium capitalize">
              {item.inventoryType.replace('_', ' ')}
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400">ID: {item.inventoryId}</Text>
          </View>
          <View className="flex-1 items-end">
            <Text className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {item.customerName || 'Not provided'}
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400">Customer</Text>
          </View>
        </View>

        {/* Pricing */}
        <View className="flex-row justify-between items-center bg-gray-50 dark:bg-gray-800/60 rounded-lg px-3 py-2 mb-2">
          <View>
            <Text className="text-xs text-gray-500 dark:text-gray-400">Original</Text>
            <Text className="text-sm line-through text-gray-500 dark:text-gray-400">
              ₹{item.originalPrice.toLocaleString()}
            </Text>
          </View>
          <View className="items-center">
            <Text className="text-xs text-gray-500 dark:text-gray-400">Discount</Text>
            <Text className="text-sm font-semibold text-red-600 dark:text-red-400">
              -{discountPercent}% (₹{discountAmount.toLocaleString()})
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-xs text-gray-500 dark:text-gray-400">Requested</Text>
            <Text className="text-base font-bold text-blue-600 dark:text-blue-400">
              ₹{item.requestedPrice.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Footer Row */}
        <View className="flex-row justify-between items-center mt-1 pt-2 border-t border-gray-100 dark:border-gray-800">
          <View className="flex-row items-center">
            <Text className="text-xs text-gray-500 dark:text-gray-400 mr-1">Store:</Text>
            <Text className="text-sm font-medium text-gray-800 dark:text-gray-200">{item.store?.name || '—'}</Text>
          </View>
          <Text className={`text-sm font-semibold ${statusColor}`}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1).toLowerCase()}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList
        data={discountRequests}
        renderItemContent={renderDiscountRequestItem}
        keyExtractor={item => item.id.toString()}
        emptyMessage={
          filters.search || filters.inventoryType || filters.status || filters.storeId
            ? 'No discount requests found matching your criteria'
            : 'No discount requests found'
        }
        header={
          <>
            <CommonHeader title="Discount Requests" description="Manage discount requests" />
            <Button
              title="Add Discount Request"
              icon="plus"
              onPress={() => router.push(`${baseHref}/AddDiscountRequest` as any)}
              variant="primary"
              size="small"
              style={{ marginBottom: 16, marginHorizontal: 8, paddingHorizontal: 12 }}
            />
            <SearchBar
              search={searchInput}
              onSearchChange={text => handleFilterChange('search', text)}
              placeholder="Search by customer name..."
              isDark={isDark}
            />
            <Button
              title="Filters"
              icon="filter"
              variant="secondary"
              size="small"
              onPress={() => setFilterModalVisible(true)}
              style={{ marginBottom: 24, marginHorizontal: 24 }}
            />
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                inventoryType: value => value || 'All Types',
                status: value => value || 'All Statuses',
                storeId: value => value || 'All Stores',
              }}
              onFilterRemove={key => handleFilterChange(key, '')}
            />
          </>
        }
        footer={<PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />}
        refreshing={loading}
        onRefresh={fetchDiscountRequests}
        isDark={isDark}
        onItemPress={item => router.push(`${baseHref}/DiscountRequestProfile?id=${item.id}` as any)}
      />
      <FilterModal
        visible={filterModalVisible}
        filters={{
          search: filters.search || '',
          inventoryType: filters.inventoryType || '',
          status: filters.status || '',
          storeId: filters.storeId || '',
        }}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        setFilterModalVisible={setFilterModalVisible}
        clearFilters={clearFilters}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}
