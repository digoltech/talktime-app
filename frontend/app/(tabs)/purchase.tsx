import { useState } from 'react';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { Button } from '@/components/ui/Button';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterModal } from '@/components/common/FilterModal';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ActiveFilters } from '@/components/common/ActiveFilters';
import { AdminExportModal } from '@/components/common/AdminExportModal';

interface FilterState {
  brand: string;
  model: string;
  search: string;
  storeId: string;
  [key: string]: string;
  purchaseStatus: string;
}

const filterConfig = [
  { key: 'brand', label: 'Brand', type: 'text' as const },
  { key: 'model', label: 'Model', type: 'text' as const },
  { key: 'storeId', label: 'Store', type: 'store' as const },
  {
    key: 'purchaseStatus',
    label: 'Purchase Status',
    options: [
      { label: 'Approved', value: 'APPROVED' },
      { label: 'Pending', value: 'PENDING' },
      { label: 'Rejected', value: 'REJECTED' },
    ],
    type: 'select' as const,
  },
];

export default function Purchase() {
  const { role } = useAuth();
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    brand: '',
    model: '',
    purchaseStatus: 'APPROVED',
    search: '',
    storeId: '',
  });
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setFilters(prev => ({ ...prev, search: value }));
    },
  });

  if (role !== 'ADMIN') {
    return <Redirect href="/(tabs)/sales" />;
  }

  const clearFilters = () => {
    setFilters({
      brand: '',
      model: '',
      purchaseStatus: 'APPROVED',
      search: '',
      storeId: '',
    });
    resetSearch();
    setFilterModalVisible(false);
  };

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
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 px-4">
      <CommonHeader title="Purchase Export" description="Export purchased inventory records" />
      <SearchBar
        isDark={false}
        onSearchChange={text => handleFilterChange('search', text)}
        placeholder="Search by brand, model, IMEI..."
        search={searchInput}
      />
      <Button
        title="Filters"
        icon="filter"
        variant="secondary"
        size="small"
        onPress={() => setFilterModalVisible(true)}
        style={{ marginBottom: 16, marginHorizontal: 8 }}
      />
      <AdminExportModal
        buttonLabel="Export Purchased"
        endpoint="/oldPhones/export-purchased"
        filters={{
          ...(filters.brand ? { brand: filters.brand } : {}),
          ...(filters.model ? { model: filters.model } : {}),
          ...(filters.purchaseStatus ? { purchaseStatus: filters.purchaseStatus } : {}),
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.storeId ? { storeId: Number(filters.storeId) } : {}),
        }}
        title="Export Purchased Phones"
      />
      <ActiveFilters
        filters={filters}
        clearFilters={clearFilters}
        isDark={false}
        filterDisplay={{
          brand: value => value || 'All Brands',
          model: value => value || 'All Models',
          purchaseStatus: value => value || 'All Status',
          storeId: value => (value ? `Store #${value}` : 'All Stores'),
        }}
        onFilterRemove={key => handleFilterChange(key as keyof FilterState, '')}
      />
      <FilterModal
        visible={filterModalVisible}
        filters={filters}
        filterConfig={filterConfig}
        handleFilterChange={handleFilterChange}
        setFilterModalVisible={setFilterModalVisible}
        clearFilters={clearFilters}
        isDark={false}
      />
    </SafeAreaView>
  );
}
