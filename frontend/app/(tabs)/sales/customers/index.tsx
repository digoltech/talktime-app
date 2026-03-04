import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyError } from '@/lib/toast';
import api from '@/services/sales.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ItemList } from '@/components/common/ItemList';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { CustomerItem } from '@/components/sale/CustomerItem';
import { Customer, CustomerRole } from '@/types/customer.types';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { PaginationControls } from '@/components/common/PaginationControls';

interface FilterState {
  city: string;
  hasLostLead: string;
  hasOpenLead: string;
  hasWonLead: string;
  inactiveDays: string;
  leadOwnerId: string;
  state: string;
  search: string;
  role: CustomerRole | '';
  [key: string]: string | null;
}

const filterConfig = [
  {
    key: 'role',
    label: 'Role',
    options: [
      { label: 'Customer', value: CustomerRole.CUSTOMER },
      { label: 'Dealer', value: CustomerRole.DEALER },
    ],
    type: 'role' as const,
  },
  { key: 'city', label: 'City', type: 'text' as const },
  { key: 'state', label: 'State', type: 'text' as const },
  {
    key: 'hasOpenLead',
    label: 'Open Lead',
    options: [
      { label: 'Yes', value: 'true' },
      { label: 'No', value: 'false' },
    ],
    type: 'select' as const,
  },
  {
    key: 'hasWonLead',
    label: 'Won Lead',
    options: [{ label: 'Yes', value: 'true' }],
    type: 'select' as const,
  },
  {
    key: 'hasLostLead',
    label: 'Lost Lead',
    options: [{ label: 'Yes', value: 'true' }],
    type: 'select' as const,
  },
  { key: 'leadOwnerId', label: 'Lead Owner ID', type: 'text' as const },
  { key: 'inactiveDays', label: 'Inactive Days', type: 'text' as const },
];

export default function CustomerIndex() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    city: '',
    hasLostLead: '',
    hasOpenLead: '',
    hasWonLead: '',
    inactiveDays: '',
    leadOwnerId: '',
    role: '',
    search: '',
    state: '',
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

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const response = await api.get('/customers', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          city: filters.city || null,
          hasLostLead: filters.hasLostLead || null,
          hasOpenLead: filters.hasOpenLead || null,
          hasWonLead: filters.hasWonLead || null,
          inactiveDays: filters.inactiveDays || null,
          leadOwnerId: filters.leadOwnerId || null,
          limit: 15,
          page,
          role: filters.role || null,
          search: filters.search || null,
          state: filters.state || null,
        },
      });
      setCustomers(response.data.data ?? []);
      setTotalPages(response.data.pagination?.totalPages ?? 1);
    } catch (error: any) {
      if (error.response?.status === 404) {
        Alert.alert('Error', 'Customers not available with the given filters', [{ text: 'OK' }]);
      }
      notifyError('Failed to load customers', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchCustomers();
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
      city: '',
      hasLostLead: '',
      hasOpenLead: '',
      hasWonLead: '',
      inactiveDays: '',
      leadOwnerId: '',
      role: '',
      search: '',
      state: '',
    });
    resetSearch();
    setPage(1);
    setFilterModalVisible(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ItemList
        data={customers}
        renderItemContent={(item: Customer) => <CustomerItem item={item} isDark={isDark} />}
        keyExtractor={item => item.id.toString()}
        emptyMessage={
          filters.search || filters.role || filters.city || filters.state || filters.hasOpenLead || filters.hasWonLead || filters.hasLostLead || filters.leadOwnerId || filters.inactiveDays
            ? 'No customers found matching your criteria'
            : 'No customers found'
        }
        header={
          <>
            <CommonHeader title="Customers" description="Manage your customers" />
            <Button
              title="Add Customer"
              icon="user-plus"
              onPress={() => router.push('/(tabs)/sales/customers/AddCustomer')}
              variant="primary"
              size="small"
              style={{ marginBottom: 16, marginHorizontal: 8, paddingHorizontal: 12 }}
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
              style={{ marginBottom: 24, marginHorizontal: 24 }}
            />
            {isAdmin && (
              <View className="mb-4 mx-4">
                <AdminExportModal
                  buttonLabel="Export Customers"
                  endpoint="/customers/export"
                  filters={{
                    ...(filters.city ? { city: filters.city } : {}),
                    ...(filters.hasLostLead === 'true' ? { hasLostLead: true } : {}),
                    ...(filters.hasOpenLead === 'true' ? { hasOpenLead: true } : {}),
                    ...(filters.hasWonLead === 'true' ? { hasWonLead: true } : {}),
                    ...(filters.inactiveDays ? { inactiveDays: Number(filters.inactiveDays) } : {}),
                    ...(filters.leadOwnerId ? { leadOwnerId: Number(filters.leadOwnerId) } : {}),
                    ...(filters.role ? { role: filters.role } : {}),
                    ...(filters.search ? { search: filters.search } : {}),
                    ...(filters.state ? { state: filters.state } : {}),
                  }}
                  title="Export Customers"
                />
              </View>
            )}
            <ActiveFilters
              filters={filters}
              clearFilters={clearFilters}
              isDark={isDark}
              filterDisplay={{
                city: value => value || 'All Cities',
                hasLostLead: value => (value === 'true' ? 'Lost Leads' : value || 'All Lost'),
                hasOpenLead: value => (value === 'true' ? 'Open Leads' : value === 'false' ? 'No Open Leads' : 'All Open'),
                hasWonLead: value => (value === 'true' ? 'Won Leads' : value || 'All Won'),
                inactiveDays: value => (value ? `Inactive ${value}+ days` : 'All Activity'),
                leadOwnerId: value => (value ? `Owner #${value}` : 'All Owners'),
                role: value => value || 'All Roles',
                state: value => value || 'All States',
              }}
              onFilterRemove={key => handleFilterChange(key, '')}
            />
          </>
        }
        footer={<PaginationControls page={page} totalPages={totalPages} setPage={setPage} isDark={isDark} />}
        refreshing={loading}
        onRefresh={fetchCustomers}
        isDark={isDark}
        onItemPress={item => router.push(`/(tabs)/sales/customers/CustomerProfile?id=${item.id}`)}
      />
      <FilterModal
        visible={filterModalVisible}
        filters={{
          city: filters.city || '',
          hasLostLead: filters.hasLostLead || '',
          hasOpenLead: filters.hasOpenLead || '',
          hasWonLead: filters.hasWonLead || '',
          inactiveDays: filters.inactiveDays || '',
          leadOwnerId: filters.leadOwnerId || '',
          role: filters.role || '',
          search: filters.search || '',
          state: filters.state || '',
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
