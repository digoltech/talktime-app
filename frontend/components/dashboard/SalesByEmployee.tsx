import { useEffect, useState } from 'react';
import { notifyError } from '@/lib/toast';
import {
  View,
  Text,
  Dimensions,
  Pressable,
  Modal,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useColorScheme } from 'nativewind';
import { PieChart } from 'react-native-chart-kit';
import DateTimePicker from '@react-native-community/datetimepicker';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/dashboard.service';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { FormModal } from '@/components/common/FormModal';
import { Button } from '@/components/ui/Button';

interface EmployeeSales {
  employeeId: number;
  employeeName?: string;
  totalSales: number;
  totalRevenue: number;
  totalQuantity: number;
}

const screenWidth = Dimensions.get('window').width;

export const SalesByEmployee = () => {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | undefined>();
  const [selectedEmployeeName, setSelectedEmployeeName] = useState('');
  const [salesData, setSalesData] = useState<EmployeeSales | null>(null);
  const [allEmployees, setAllEmployees] = useState<EmployeeSales[]>([]);
  const [loading, setLoading] = useState(false);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);

  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1));
  const [endDate, setEndDate] = useState(new Date());
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const formatDate = (date: Date) =>
    date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const handleConfirmRange = () => {
    if (tempStart > tempEnd) {
      notifyError('Start date must be before end date' );
      return;
    }
    setStartDate(tempStart);
    setEndDate(tempEnd);
    setIsModalVisible(false);
  };

  const handleSelectEmployee = (id?: string, name?: string) => {
    setSelectedEmployeeId(id);
    setSelectedEmployeeName(name || '');
  };

  useEffect(() => {
    if (!accessToken) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const endpoint = selectedEmployeeId
          ? `/salesAnalytics/by-employee/${selectedEmployeeId}`
          : `/salesAnalytics/by-employee`;

        const response = await api.get(endpoint, {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: {
            startDate: startDate.toISOString().split('T')[0],
            endDate: endDate.toISOString().split('T')[0],
          },
        });

        if (selectedEmployeeId) {
          setSalesData(response.data);
          setAllEmployees([]);
        } else {
          setAllEmployees(response.data.employees || []);
          setSalesData(null);
        }
      } catch (error: any) {
        notifyError('Failed to load sales data', { title: 'Error' });
        setSalesData(null);
        setAllEmployees([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [accessToken, selectedEmployeeId, startDate, endDate]);

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(139,92,246,${opacity})` : `rgba(79,70,229,${opacity})`),
    strokeWidth: 2,
    decimalPlaces: 0,
  };

  // Chart data for single employee or all employees
  const pieData =
    selectedEmployeeId && salesData
      ? [
          {
            name: 'Revenue',
            population: salesData.totalRevenue,
            color: isDark ? '#8B5CF6' : '#6366F1',
            legendFontColor: isDark ? '#D1D5DB' : '#4B5563',
            legendFontSize: 12,
          },
          {
            name: 'Quantity',
            population: salesData.totalQuantity,
            color: isDark ? '#10B981' : '#059669',
            legendFontColor: isDark ? '#D1D5DB' : '#4B5563',
            legendFontSize: 12,
          },
        ]
      : allEmployees.length > 0
      ? allEmployees.map((emp, i) => ({
          name: emp.employeeName || `Emp ${emp.employeeId}`,
          population: emp.totalRevenue,
          color: ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6', '#14B8A6'][i % 7],
          legendFontColor: isDark ? '#D1D5DB' : '#4B5563',
          legendFontSize: 12,
        }))
      : [];
  const exportRows = selectedEmployeeId && salesData
    ? [
        {
          employeeId: salesData.employeeId,
          employeeName: salesData.employeeName || selectedEmployeeName || '',
          totalSales: salesData.totalSales,
          totalRevenue: salesData.totalRevenue,
          totalQuantity: salesData.totalQuantity,
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
        },
      ]
    : allEmployees.map((employee) => ({
        employeeId: employee.employeeId,
        employeeName: employee.employeeName || '',
        totalSales: employee.totalSales,
        totalRevenue: employee.totalRevenue,
        totalQuantity: employee.totalQuantity,
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
      }));

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden mb-6">
      {/* Header */}
      <View className="px-5 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-1">Sales by Employee</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          {selectedEmployeeName ? selectedEmployeeName : 'All Employees'} | {formatDate(startDate)} →{' '}
          {formatDate(endDate)}
        </Text>

        <View className="flex-row mt-4 gap-2">
          <View className="flex-1">
            <EmployeeSelector selectedEmployee={selectedEmployeeId} onSelectEmployee={handleSelectEmployee} />
          </View>
          <Pressable
            onPress={() => setIsModalVisible(true)}
            className="px-4 py-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl items-center justify-center flex-1"
          >
            <Text className="text-sm font-semibold text-white">Select Date Range</Text>
          </Pressable>
        </View>
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export Employees"
            endpoint="/salesAnalytics/export"
            filters={{ reportType: 'SALES_BY_EMPLOYEE', rows: exportRows }}
            fullWidth
            title="Export Sales by Employee"
            description="Exports the current employee view and selected date range."
          />
        </View>
      </View>

      {/* Date Range Modal */}
      <FormModal
        visible={isModalVisible}
        title="Select Date Range"
        description="Apply a date range for the current employee analytics view."
        onClose={() => setIsModalVisible(false)}
      >
            <View className="space-y-5">
              <View>
                <Text className="text-sm text-gray-600 dark:text-gray-400 mb-2">Start Date</Text>
                <Pressable
                  onPress={() => setShowStartPicker(true)}
                  className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl"
                >
                  <Text className="text-base text-gray-900 dark:text-white">{formatDate(tempStart)}</Text>
                </Pressable>
                {showStartPicker && (
                  <DateTimePicker
                    value={tempStart}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(e, date) => {
                      setShowStartPicker(Platform.OS === 'ios');
                      if (date) setTempStart(date);
                    }}
                  />
                )}
              </View>

              <View>
                <Text className="text-sm text-gray-600 dark:text-gray-400 mb-2">End Date</Text>
                <Pressable
                  onPress={() => setShowEndPicker(true)}
                  className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl"
                >
                  <Text className="text-base text-gray-900 dark:text-white">{formatDate(tempEnd)}</Text>
                </Pressable>
                {showEndPicker && (
                  <DateTimePicker
                    value={tempEnd}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(e, date) => {
                      setShowEndPicker(Platform.OS === 'ios');
                      if (date) setTempEnd(date);
                    }}
                  />
                )}
              </View>
            </View>

            <View className="flex-row justify-between mt-6">
              <View className="mr-2 flex-1">
                <Button title="Cancel" variant="outline" size="small" onPress={() => setIsModalVisible(false)} />
              </View>
              <View className="flex-1">
                <Button title="Confirm" variant="primary" size="small" onPress={handleConfirmRange} />
              </View>
            </View>
      </FormModal>

      {/* Data */}
      {loading ? (
        <CardSkeleton cards={2} />
      ) : selectedEmployeeId && salesData ? (
        // Single Employee View
        <>
          <View className="px-5 py-4 bg-indigo-50/40 dark:bg-gray-800/50">
            <View className="flex-row justify-between gap-3">
              {[
                { label: 'Total Sales', value: salesData.totalSales },
                { label: 'Total Revenue', value: currency(salesData.totalRevenue) },
                { label: 'Total Quantity', value: salesData.totalQuantity },
              ].map((item, i) => (
                <View
                  key={i}
                  className="flex-1 bg-white dark:bg-gray-900/60 rounded-xl p-3 border border-gray-100 dark:border-gray-700"
                >
                  <Text className="text-xs text-gray-500 dark:text-gray-400 uppercase mb-1">{item.label}</Text>
                  <Text className="text-lg font-bold text-gray-900 dark:text-white">{item.value}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className="px-5 py-5">
            <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">Sales Distribution</Text>
            <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
              <PieChart
                data={pieData}
                width={screenWidth - 70}
                height={220}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="20"
                absolute
              />
            </View>
          </View>
        </>
      ) : allEmployees.length > 0 ? (
        // All Employees View
        <ScrollView className="p-5">
          <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">All Employees Overview</Text>
          <PieChart
            data={pieData}
            width={screenWidth - 50}
            height={220}
            chartConfig={chartConfig}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="20"
            absolute
          />
          <View>
            {allEmployees.map(item => (
              <View className="mt-4 p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-100 dark:border-gray-700">
                <Text className="text-base font-bold text-gray-900 dark:text-white">{item.employeeName}</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400">Sales: {item.totalSales}</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400">Revenue: {currency(item.totalRevenue)}</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400">Quantity: {item.totalQuantity}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <View className="px-5 py-8 items-center">
          <Text className="text-gray-500 dark:text-gray-400 text-center">No data available.</Text>
        </View>
      )}
    </View>
  );
};

export default SalesByEmployee;
