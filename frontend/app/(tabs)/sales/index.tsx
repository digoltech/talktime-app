import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View, Text } from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyError } from '@/lib/toast';
import api from '@/services/sales.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { IndexActionBar, getAnalysisRoute } from '@/components/common/IndexActionBar';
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

export const SaleItem = ({ item }: { item: UISale }) => {
  const invType = item.inventoryType || 'OLD_PHONE';
  const chip = (txt: string, variant: 'neutral' | 'green' | 'red' | 'blue' | 'purple' = 'neutral') => {
    const map: Record<typeof variant, string> = {
      blue: 'bg-sky-100 dark:bg-sky-900/20 text-sky-800 dark:text-gray-200',
      green: 'bg-emerald-100 dark:bg-emerald-900/20 text-emerald-800 dark:text-gray-200',
      neutral: 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200',
      purple: 'bg-violet-100 dark:bg-violet-900/20 text-violet-800 dark:text-gray-200',
      red: 'bg-rose-100 dark:bg-rose-900/20 text-rose-800 dark:text-rose-300',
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
  const { accessToken, role } = useAuth();
  const [sales, setSales] = useState<UISale[]>([]);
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
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setFilters(prev => ({ ...prev, search: value }));
      setPage(1);
    },
  });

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
        createdAt: s.createdAt,
        customer: { id: s.customer?.id, name: s.customer?.name },
        id: s.id,
        inventoryType: s.inventoryType ?? 'OLD_PHONE',
        paymentMethod: s.paymentMethod,
        status: s.status,
        store: { id: s.store?.id, name: s.store?.name },
        totalPrice: s.totalPrice,
      }));

      setSales(list);
      setTotalPages(response.data?.totalPages || 1);
    } catch (error: any) {
      console.error('Error fetching sales:', error?.message, error?.stack);
      notifyError('Failed to load sales', { title: 'Error' });
      if (error?.response?.status === 401) {
        router.push('/auth/login');
      }
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, page, filters]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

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
      inventoryType: '',
      paymentMethod: '',
      search: '',
      status: '',
      storeId: '',
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList<UISale>
        data={sales}
        renderItemContent={(item: UISale) => <SaleItem item={item} />}
        keyExtractor={item => String(item.id)}
        emptyMessage={
          filters.search || filters.inventoryType || filters.paymentMethod || filters.status || filters.storeId
            ? 'No sales found matching your criteria'
            : 'No sales found'
        }
        header={
          <>
            <IndexActionBar
              addAction={{
                title: 'Add',
                icon: 'plus',
                onPress: () => router.push('/(tabs)/sales/add'),
              }}
              analysisAction={{
                title: 'Analysis',
                icon: 'line-chart',
                onPress: () => router.push(getAnalysisRoute(role, 'general') as any),
              }}
              exportAction={{
                buttonLabel: 'Export',
                endpoint: '/sales/export',
                filters: {
                  ...(filters.inventoryType ? { inventoryType: filters.inventoryType } : {}),
                  ...(filters.paymentMethod ? { paymentMethod: filters.paymentMethod } : {}),
                  ...(filters.search ? { search: filters.search } : {}),
                  ...(filters.status ? { status: filters.status } : {}),
                  ...(filters.storeId ? { storeId: Number(filters.storeId) } : {}),
                },
                title: 'Export Sales',
              }}
            />
            <Button
              title="Check Customers"
              icon="user"
              iconSize={20}
              variant="secondary"
              size="small"
              onPress={() => router.push('/(tabs)/sales/customers')}
              style={{ marginBottom: 16, marginHorizontal: 16 }}
            />
            <Button
              title="CRM Analytics"
              icon="area-chart"
              iconSize={20}
              variant="ternary"
              size="small"
              onPress={() => router.push('/(tabs)/sales/analysis')}
              style={{ marginBottom: 16, marginHorizontal: 16 }}
            />
            <SearchBar
              search={searchInput}
              onSearchChange={text => handleFilterChange('search', text)}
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
      <FilterModal
        visible={filterModalVisible}
        filters={Object.fromEntries(
          Object.entries(filters).map(([k, v]) => [k, k === 'search' ? searchInput : v === null ? '' : v])
        )}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        setFilterModalVisible={setFilterModalVisible}
        clearFilters={clearFilters}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}
