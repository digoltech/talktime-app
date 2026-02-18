// components/common/EmployeeSelector.tsx
import { useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList, TextInput, Modal, ActivityIndicator, Platform } from 'react-native';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { useAuth } from '@/context/AuthContext';
import api from '@/api/api';

interface User {
  id: number;
  name: string;
  storeId: number;
  storeName: string;
  email: string;
}

interface EmployeeSelectorProps {
  selectedEmployee: string | undefined;
  onSelectEmployee: (employeeId: string | undefined, employeeName?: string) => void;
}

const EmployeeSelector = ({ selectedEmployee, onSelectEmployee }: EmployeeSelectorProps) => {
  const { accessToken } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const limit = 30;

  const fetchUsers = async (search = '', pageNum = 1) => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const response = await api.get('/users', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { search, limit, page: pageNum },
      });
      const { users, totalPages } = response.data;
      setEmployees(users || []);
      setTotalPages(totalPages || 1);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to fetch employees',
      });
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(searchQuery, page);
  }, [accessToken, page]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPage(1); // Reset to first page on new search
    fetchUsers(query, 1);
  };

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
              value={searchQuery}
              onChangeText={handleSearch}
              placeholder="Search employees..."
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              className="px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-sm border border-gray-200 dark:border-gray-700 mb-4"
              accessibilityLabel="Search employees input"
            />
            {loading ? (
              <ActivityIndicator size="large" color={isDark ? '#8B5CF6' : '#6366F1'} />
            ) : employees.length === 0 ? (
              <Text className="text-gray-500 dark:text-gray-400 text-center mt-4">No employees found</Text>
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
