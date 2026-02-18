// screens/sales/index.tsx (your SalesIndex)
import { debounce } from 'lodash';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useState, useEffect, useCallback } from 'react';

import api from '@/api/api';
import { Store } from '@/types/store.types';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { PaginationControls } from '@/components/common/PaginationControls';
import { InventoryType, PaymentMethod, SaleStatus } from '@/types/sale.types';

export type UISale = {
  id: number;
  createdAt: string;
  paymentMethod: 'CASH' | 'CARD' | 'UPI';
  totalPrice: number;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  inventoryType?: 'OLD_PHONE' | 'NEW_PHONE' | 'OTHER_INVENTORY'; // optional, default old phone
  customer: { id: number; name: string };
  store: { id: number; name: string };
};

export const SaleItem = ({ item, isDark }: { item: UISale; isDark: boolean }) => {
  const invType = item.inventoryType || 'OLD_PHONE';
  const chip = (txt: string, variant: 'neutral' | 'green' | 'red' | 'blue' | 'purple' = 'neutral') => {
    const map: Record<typeof variant, string> = {
      neutral: 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200',
      green: 'bg-emerald-100 dark:bg-emerald-900/20 text-emerald-800 dark:text-gray-200',
      red: 'bg-rose-100 dark:bg-rose-900/20 text-rose-800 dark:text-rose-300',
      blue: 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-gray-200',
      purple: 'bg-violet-100 dark:bg-violet-900/20 text-violet-800 dark:text-gray-200',
    };
    return (
      <Text className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${map[variant]} mr-2`} numberOfLines={1}>
        {txt}
      </Text>
    );
  };

  const currency = (n: number) => `₹${(n || 0).toLocaleString()}`;

  return (
    <View>
      {/* Title row */}
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-bold text-gray-900 dark:text-white" numberOfLines={1}>
          {item.customer?.name || 'Customer'}
        </Text>
        <Text className="text-base font-extrabold text-gray-900 dark:text-white ml-3">{currency(item.totalPrice)}</Text>
      </View>

      {/* Chips */}
      <View className="flex-row items-center mt-2 flex-wrap">
        {chip(
          invType.replace('_', ' '),
          invType === 'OLD_PHONE' ? 'purple' : invType === 'NEW_PHONE' ? 'blue' : 'purple',
        )}
        {chip(item.paymentMethod, 'blue')}
        {chip(item.status, item.status === 'COMPLETED' ? 'green' : item.status === 'CANCELLED' ? 'red' : 'neutral')}
      </View>

      {/* Store + meta */}
      <View className="mt-3">
        <Text className="text-sm text-gray-600 dark:text-gray-300" numberOfLines={1}>
          Store: {item.store?.name ?? '—'} (#{item.store?.id ?? '—'})
        </Text>
        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Sale ID: {item.id} • {new Date(item.createdAt).toLocaleString()}
        </Text>
      </View>
    </View>
  );
};
interface FilterState {
  search: string | '';
  storeId: string | null;
  status: SaleStatus | '';
  [key: string]: string | null;
  inventoryType: InventoryType | '';
  paymentMethod: PaymentMethod | '';
}

const filterConfig = [
  {
    key: 'inventoryType',
    label: 'Inventory Type',
    options: Object.values(InventoryType).map(type => ({ label: type.replace('_', ' '), value: type })),
    type: 'select' as const,
  },
  {
    key: 'paymentMethod',
    label: 'Payment Method',
    options: Object.values(PaymentMethod).map(method => ({ label: method, value: method })),
    type: 'select' as const,
  },
  {
    key: 'status',
    label: 'Status',
    options: Object.values(SaleStatus).map(status => ({ label: status, value: status })),
    type: 'select' as const,
  },
  { key: 'storeId', label: 'Store', type: 'store' as const },
  { key: 'search', label: 'Search', type: 'text' as const },
];

export default function SalesIndex() {
  const { accessToken } = useAuth();
  const [sales, setSales] = useState<UISale[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    inventoryType: '',
    paymentMethod: '',
    search: '',
    status: '',
    storeId: '',
  });
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const fetchSales = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const params = {
        inventoryType: filters.inventoryType || undefined,
        limit: 15,
        page,
        paymentMethod: filters.paymentMethod || undefined,
        search: filters.search || undefined,
        status: filters.status || undefined,
        storeId: filters.storeId || undefined,
      };
      const response = await api.get('/sales', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });

      const list: UISale[] = (response.data?.sales || []).map((s: any) => ({
        id: s.id,
        createdAt: s.createdAt,
        paymentMethod: s.paymentMethod,
        totalPrice: s.totalPrice,
        status: s.status,
        inventoryType: s.inventoryType ?? 'OLD_PHONE',
        customer: { id: s.customer?.id, name: s.customer?.name },
        store: { id: s.store?.id, name: s.store?.name },
      }));

      setSales(list);
      setTotalPages(response.data?.pagination?.totalPages || 1);

      if (response.data?.stores) setStores(response.data.stores);
    } catch (error: any) {
      console.error('Error fetching sales:', error?.message, error?.stack);
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error?.response?.data?.message || 'Failed to load sales',
        type: 'error',
      });
      if (error?.response?.status === 401) {
        router.push('/auth/login');
      }
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, page, filters]);

  // Debounced search
  const debouncedSearch = useCallback(
    debounce((search: string) => {
      setFilters(prev => ({ ...prev, search }));
      setPage(1);
    }, 400),
    [],
  );

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  useEffect(() => {
    // Clean up debounce on unmount
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      inventoryType: '',
      paymentMethod: '',
      search: '',
      status: '',
      storeId: '',
    });
    setPage(1);
    setFilterModalVisible(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList<UISale>
        data={sales}
        renderItemContent={(item: UISale) => <SaleItem item={item} isDark={isDark} />}
        keyExtractor={item => String(item.id)}
        emptyMessage={
          filters.search || filters.inventoryType || filters.paymentMethod || filters.status || filters.storeId
            ? 'No sales found matching your criteria'
            : 'No sales found'
        }
        header={
          <>
            <CommonHeader title="Sales" description="Manage your sales" />
            <Button
              title="Add New Sale"
              icon="plus"
              iconSize={20}
              variant="primary"
              size="small"
              onPress={() => router.push('/(tabs)/sales/add')}
              style={{ marginBottom: 16, marginHorizontal: 16 }}
            />
            <View className="flex-row justify-between items-center mb-2 mx-3">
              <Button
                title="Customers"
                icon="users"
                iconSize={18}
                variant="secondary"
                size="small"
                onPress={() => router.push('/(tabs)/sales/customers')}
                accessibilityLabel="Navigate to customers list"
                style={{ marginBottom: 8, marginHorizontal: 0 }}
              />
              <Button
                title="Discount Requests"
                icon="percent"
                iconSize={18}
                variant="primary"
                size="small"
                onPress={() => router.push('/(tabs)/sales/discountRequest')}
                style={{ marginBottom: 8, marginHorizontal: 0 }}
              />
            </View>
            <SearchBar
              search={filters.search}
              onSearchChange={text => debouncedSearch(text)}
              placeholder="Search by customer name or phone…"
              isDark={isDark}
            />
            <Button
              title="Filters"
              icon="filter"
              iconSize={20}
              variant="secondary"
              size="small"
              onPress={() => setFilterModalVisible(true)}
              style={{ marginBottom: 16, marginHorizontal: 16 }}
            />
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                inventoryType: v => v || 'All Types',
                paymentMethod: v => v || 'All Methods',
                search: v => v || 'No Search',
                status: v => v || 'All Statuses',
                storeId: v => (v ? `Store #${v}` : 'All Stores'),
              }}
              onFilterRemove={key => handleFilterChange(key, '')}
            />
          </>
        }
        footer={<PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />}
        refreshing={loading}
        onRefresh={fetchSales}
        isDark={isDark}
        onItemPress={item => router.push(`/(tabs)/sales/SaleProfile?id=${item.id}`)}
      />
      <Toast />
      <FilterModal
        visible={filterModalVisible}
        filters={Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, v === null ? '' : v]))}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        setFilterModalVisible={setFilterModalVisible}
        clearFilters={clearFilters}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}
