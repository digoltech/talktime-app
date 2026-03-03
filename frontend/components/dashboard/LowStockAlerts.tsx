// components/dashboard/LowStockAlerts.tsx
import { useEffect, useState } from 'react';
import { notifyError } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import {
  View,
  Text,
  ActivityIndicator,
  Dimensions,
  Pressable,
  Modal,
  ScrollView,
  Platform,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { useColorScheme } from 'nativewind';
import { BarChart } from 'react-native-chart-kit';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/newPhone.service';
import { AdminExportModal } from '../common/AdminExportModal';
import { Button } from '../ui/Button';

interface PhoneVariant {
  id: number;
  ram: string;
  storage: string;
  color: string;
  price: number;
  stock: number;
  stockThreshold: number;
  isBase: boolean;
  isActive: boolean;
  discountId: number | null;
}

interface Phone {
  id: number;
  brand: string;
  model: string;
  baseRam: string;
  baseStorage: string;
  baseColor: string;
  basePrice: number;
  basePhoto: string;
  totalStock: number;
  phoneLink: string;
  createdAt: string;
  updatedAt: string;
  store: { id: number; name: string };
  discount: {
    id: number;
    discountType: string;
    discountCardType: string | null;
    discountDuration: string | null;
    companyDiscount: number;
    shopDiscount: number;
  } | null;
  variants: PhoneVariant[];
}

interface LowStockResponse {
  message: string;
  phones: Phone[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const screenWidth = Dimensions.get('window').width;

const LowStockAlerts = () => {
  const { accessToken } = useAuth();
  const [lowStockData, setLowStockData] = useState<LowStockResponse | null>(null);
  const [threshold, setThreshold] = useState('2');
  const [tempThreshold, setTempThreshold] = useState(threshold);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    const fetchLowStockData = async () => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const response = await api.get('/newPhones/low-stock', {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { threshold },
        });
        setLowStockData(response.data);
      } catch (error: any) {
        notifyError('Failed to load low stock data', { title: 'Error' });
        setLowStockData(null);
      } finally {
        setLoading(false);
      }
    };
    fetchLowStockData();
  }, [accessToken, threshold]);

  const handleShowDetails = () => {
    setIsModalVisible(true);
  };

  const handleCloseModal = () => {
    setIsModalVisible(false);
  };

  const handleThresholdChange = () => {
    const numThreshold = Number(tempThreshold);
    if (isNaN(numThreshold) || numThreshold < 0) {
      notifyError('Please enter a valid number', { title: 'Invalid Threshold' });
      return;
    }
    setThreshold(tempThreshold);
  };

  if (loading) return <CardSkeleton />;



  if (!lowStockData || lowStockData.phones.length === 0) {
    return (
      <View className="bg-white dark:bg-gray-900 rounded-2xl  overflow-hidden mt-0 border border-gray-100 dark:border-gray-800">
        <View className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Low Stock Alerts</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
            No low stock alerts available for threshold {threshold}
          </Text>
          <View className="flex-row mt-4 gap-3">
            <TextInput
              value={tempThreshold}
              onChangeText={setTempThreshold}
              keyboardType="numeric"
              placeholder="Set stock threshold"
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-sm border border-gray-200 dark:border-gray-700"
              accessibilityLabel="Stock threshold input"
            />
            <Pressable
              onPress={handleThresholdChange}
              className="px-4 py-3 bg-red-600 dark:bg-red-500 rounded-xl items-center justify-center "
              accessibilityLabel="Apply stock threshold"
            >
              <Text className="text-sm font-semibold text-white">Apply</Text>
            </Pressable>
          </View>
        </View>
        <View className="px-6 py-8 items-center">
          <Text className="text-gray-500 dark:text-gray-400 text-center">No low stock data available</Text>
        </View>
      </View>
    );
  }

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const labels = lowStockData.phones.map(p => `${p.brand} ${p.model}`.slice(0, 15)); // Truncate for chart readability
  const data = lowStockData.phones.map(p => p.totalStock);
  const totalLowStockItems = lowStockData.phones.reduce((acc, p) => acc + p.totalStock, 0);
  const totalModels = lowStockData.phones.length;
  const exportRows = lowStockData.phones.map((phone) => ({
    brand: phone.brand,
    model: phone.model,
    storeName: phone.store.name,
    totalStock: phone.totalStock,
    threshold,
    basePrice: phone.basePrice,
    variantCount: phone.variants.length,
    variants: phone.variants.map((variant) => `${variant.ram}/${variant.storage}/${variant.color}:${variant.stock}`).join(', '),
  }));

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(239, 68, 68, ${opacity})` : `rgba(220, 38, 38, ${opacity})`),
    strokeWidth: 2,
    barPercentage: 0.7,
    decimalPlaces: 0,
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
      strokeWidth: 1,
    },
    propsForLabels: {
      fontSize: 11,
      fontWeight: '600',
      fill: isDark ? '#D1D5DB' : '#4B5563',
    },
  };

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl  overflow-hidden mb-6 border border-gray-100 dark:border-gray-800">
      <View className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white">Low Stock Alerts</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
          Stock levels below threshold ({threshold} units)
        </Text>
        <View className="flex-row mt-4 gap-3">
          <TextInput
            value={tempThreshold}
            onChangeText={setTempThreshold}
            keyboardType="numeric"
            placeholder="Set stock threshold"
            placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
            className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-sm border border-gray-200 dark:border-gray-700"
            accessibilityLabel="Stock threshold input"
          />
          <Pressable
            onPress={handleThresholdChange}
            className="px-4 py-3 bg-red-600 dark:bg-red-500 rounded-xl items-center justify-center "
            accessibilityLabel="Apply stock threshold"
            >
              <Text className="text-sm font-semibold text-white">Apply</Text>
            </Pressable>
          </View>
          <View className="mt-4">
            <AdminExportModal
              buttonLabel="Export Alerts"
              endpoint="/salesAnalytics/export"
              filters={{ reportType: 'LOW_STOCK_ALERTS', rows: exportRows }}
              fullWidth
              title="Export Low Stock Alerts"
              description="Exports the current low stock alert view using the active threshold."
            />
          </View>
        </View>

      <Modal animationType="slide" transparent={true} visible={isModalVisible} onRequestClose={handleCloseModal}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[80%] ">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-5">Low Stock Details</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {lowStockData.phones.map((phone, index) => (
                <View
                  key={index}
                  className="bg-gray-50 dark:bg-gray-800/70 rounded-xl p-4 border border-gray-100 dark:border-gray-700  mb-3"
                >
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-1">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">
                        {phone.brand} {phone.model}
                      </Text>
                      <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">Store: {phone.store.name}</Text>
                    </View>
                    <Text className="text-lg font-bold text-red-600 dark:text-red-400">{phone.totalStock} units</Text>
                  </View>
                  <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-3">
                    <View
                      className="h-full bg-gradient-to-r from-red-500 to-orange-500 rounded-full"
                      style={{ width: `${(phone.totalStock / Number(threshold)) * 100}%` }}
                    />
                  </View>
                  <View className="mb-3">
                    <Text className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">Variants</Text>
                    {phone.variants.map((variant, vIndex) => (
                      <View
                        key={vIndex}
                        className="flex-row justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                      >
                        <Text className="text-sm text-gray-600 dark:text-gray-400">
                          {variant.ram}/{variant.storage}/{variant.color}
                        </Text>
                        <Text className="text-sm font-semibold text-red-600 dark:text-red-400">
                          {variant.stock} units
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm text-gray-600 dark:text-gray-400">
                      Base Price: {currency(phone.basePrice)}
                    </Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-400">
                      Discount: {phone.discount ? `${phone.discount.companyDiscount}%` : 'None'}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <Button title="Close" size="small" variant="danger" onPress={handleCloseModal} />
          </View>
        </View>
      </Modal>

      <View className="px-6 py-5 bg-gradient-to-r from-red-50 to-orange-50 dark:from-gray-800 dark:to-gray-800">
        <View className="flex-row justify-between gap-4">
          <View className="flex-1 bg-white dark:bg-gray-900/70 rounded-xl p-4 border border-red-100 dark:border-gray-700 ">
            <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
              Total Low Stock Items
            </Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white">{totalLowStockItems}</Text>
          </View>
          <View className="flex-1 bg-white dark:bg-gray-900/70 rounded-xl p-4 border border-orange-100 dark:border-gray-700 ">
            <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
              Total Models
            </Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white">{totalModels}</Text>
          </View>
        </View>
      </View>

      <View className="bg-white dark:bg-gray-900 rounded-xl overflow-hidden border border-gray-100 dark:border-gray-800 px-6 py-4">
        {data.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <BarChart
              data={{
                labels: labels.map(label => (label.length > 10 ? label.slice(0, 10) + '…' : label)),
                datasets: [{ data }],
              }}
              width={Math.max(screenWidth, labels.length * 80)} // dynamic width for readability
              height={260}
              yAxisSuffix=" u"
              fromZero
              showValuesOnTopOfBars
              withInnerLines
              chartConfig={{
                backgroundGradientFrom: isDark ? '#111827' : '#fff',
                backgroundGradientTo: isDark ? '#111827' : '#fff',
                decimalPlaces: 0,
                barPercentage: 0.6,
                color: (opacity = 1) => (isDark ? `rgba(239,68,68,${opacity})` : `rgba(220,38,38,${opacity})`),
                labelColor: (opacity = 1) => (isDark ? `rgba(209,213,219,${opacity})` : `rgba(55,65,81,${opacity})`),
                style: { borderRadius: 16 },
                propsForBackgroundLines: {
                  strokeDasharray: '',
                  stroke: isDark ? '#374151' : '#E5E7EB',
                  strokeWidth: 1,
                },
                propsForLabels: {
                  fontSize: 10,
                  rotation: Platform.OS === 'ios' ? 0 : 15,
                },
              }}
              style={{
                marginVertical: 12,
                borderRadius: 16,
                paddingRight: 12,
                marginLeft: 8,
              }}
              verticalLabelRotation={45} // tilt labels to fit
              segments={5}
              yAxisLabel=""
            />
          </ScrollView>
        ) : (
          <View className="h-[240px] items-center justify-center">
            <Text className="text-gray-400 dark:text-gray-500">No low stock data available</Text>
          </View>
        )}
      </View>

      <View className="px-6 py-5">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-lg font-bold text-gray-900 dark:text-white">Low Stock Details</Text>
          <Button title="Show Details" size="extra-small" variant="danger" onPress={handleShowDetails} />
        </View>
      </View>
    </View>
  );
};

export default LowStockAlerts;
export { LowStockAlerts };
