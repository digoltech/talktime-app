// components/common/EmployeeSelector.tsx
import { useEffect, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { View, Text, Pressable, FlatList, TextInput, Modal, ActivityIndicator } from 'react-native';

import { notifyError } from '@/lib/toast';
import api from '@/services/users.service';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

import { useEventCallback } from '../../hooks/useEventCallback';
interface User {
  id: number;
  name: string;
  email: string;
  storeId: number;
  storeName: string;
}

interface EmployeeSelectorProps {
  selectedEmployee: string | undefined;
  onSelectEmployee: (employeeId: string | undefined, employeeName?: string) => void;
}

const EmployeeSelector = ({ onSelectEmployee, selectedEmployee }: EmployeeSelectorProps) => {
  const { accessToken, role, storeId } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const limit = 30;

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 400,
    minLength: 2,
    onDebouncedChange: value => {
      setSearchQuery(value);
      setPage(1);
    },
  });

  const fetchUsers = async (search = '', pageNum = 1) => {
    if (!accessToken) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const isAdmin = role === 'ADMIN';
      const endpoint = isAdmin ? '/users' : storeId ? `/users/store/${storeId}` : null;

      if (!endpoint) {
        setEmployees([]);
        setTotalPages(1);
        return;
      }

      const response = await api.get(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit, page: pageNum, search: search || undefined },
      });

      const users = response.data?.users || [];
      const pages = response.data?.pagination?.totalPages || 1;

      setEmployees(users);
      setTotalPages(pages);
    } catch (error: any) {
      const mapped = mapApiError(error, { action: 'Load employees' });
      setErrorMessage(mapped.message);
      notifyError(error, { fallbackMessage: 'Failed to fetch employees', title: 'Error' });
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsersEvent = useEventCallback((...args: Parameters<typeof fetchUsers>) => fetchUsers(...args));
  useEffect(() => {
    return scheduleAfterRender(() => {
      fetchUsersEvent(searchQuery, page);
    });
  }, [accessToken, page, role, storeId, fetchUsersEvent, searchQuery]);

  const handleSelect = (employee: User) => {
    onSelectEmployee(employee.id.toString(), employee.name);
    setModalVisible(false);
  };

  const handleLoadMore = () => {
    if (page < totalPages && !loading) {
      setPage(prev => prev + 1);
    }
  };

  return (
    <View>
      <Pressable
        onPress={() => {
          setModalVisible(true);
        }}
        className="px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700"
        accessibilityLabel="Select employee"
      >
        <Text className="text-sm font-medium text-gray-900 dark:text-white">
          {selectedEmployee
            ? employees.find(e => e.id.toString() === selectedEmployee)?.name || 'Selected Employee'
            : 'Select Employee'}
        </Text>
      </Pressable>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[80%] shadow-lg">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Select Employee</Text>
            <TextInput
              value={searchInput}
              onChangeText={handleSearchInput}
              placeholder="Search employees..."
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              className="px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-sm border border-gray-200 dark:border-gray-700 mb-4"
              accessibilityLabel="Search employees input"
            />
            {loading && !employees.length ? (
              <ListSkeleton rows={4} showSearch={false} />
            ) : errorMessage && !employees.length ? (
              <EmptyStateCard
                actionLabel="Retry"
                description={errorMessage}
                icon="alert-circle"
                iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
                iconColor="#D93025"
                onAction={() => void fetchUsers(searchQuery, page)}
                title="Could not load employees"
              />
            ) : employees.length === 0 ? (
              <EmptyStateCard
                actionLabel={searchQuery ? 'Clear search' : undefined}
                description={searchQuery ? 'No staff members match your search.' : 'No employees available.'}
                icon="users"
                onAction={
                  searchQuery
                    ? () => {
                        resetSearch('');
                        setPage(1);
                      }
                    : undefined
                }
                title="No employees found"
              />
            ) : (
              <FlatList
                data={employees}
                keyExtractor={item => item.id.toString()}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => handleSelect(item)}
                    className={`p-3 border-b border-gray-200 dark:border-gray-700 ${
                      selectedEmployee === item.id.toString() ? 'bg-blue-100 dark:bg-blue-900' : ''
                    }`}
                    accessibilityLabel={`Select ${item.name}`}
                  >
                    <Text className="text-sm font-medium text-gray-900 dark:text-white">{item.name}</Text>
                    <Text className="text-xs text-gray-500 dark:text-gray-400">{item.storeName}</Text>
                  </Pressable>
                )}
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.5}
                ListFooterComponent={
                  loading && page > 1 ? <ActivityIndicator size="small" color={isDark ? '#8B5CF6' : '#6366F1'} /> : null
                }
                style={{ maxHeight: '60%' }}
              />
            )}
            <Pressable
              onPress={() => {
                setModalVisible(false);
              }}
              className="mt-4 py-3 bg-gray-200 dark:bg-gray-700 rounded-xl shadow-sm"
              accessibilityLabel="Close employee selector modal"
            >
              <Text className="text-center text-base font-semibold text-gray-700 dark:text-gray-300">Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export { EmployeeSelector };
