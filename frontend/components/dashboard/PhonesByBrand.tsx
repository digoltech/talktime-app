// components/dashboard/PhonesByBrand.tsx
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
  TouchableOpacity,
} from 'react-native';
import { useColorScheme } from 'nativewind';
import { BarChart } from 'react-native-chart-kit';
import { BrandSelector } from '@/components/common/BrandSelector'; // Adjust import as needed
import { useAuth } from '@/context/AuthContext';
import api from '@/services/newPhone.service';
import { StoreSelector } from '../common/StoreSelector';
import { Button } from '../ui/Button';
import { AdminExportModal } from '../common/AdminExportModal';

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
  availability: boolean;
  phoneLink: string;
  createdAt: string;
  updatedAt: string;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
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

interface PhonesByBrandResponse {
  message: string;
  phones: Phone[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const screenWidth = Dimensions.get('window').width;

const PhonesByBrand = () => {
  const { accessToken } = useAuth();
  const [phonesData, setPhonesData] = useState<PhonesByBrandResponse | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | undefined>(undefined);
  const [selectedStore, setSelectedStore] = useState<string | undefined>(undefined);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    const fetchPhonesData = async () => {
      if (!accessToken || !selectedBrand) return;
      setLoading(true);
      try {
        const response = await api.get(`/newPhones/brand/${encodeURIComponent(selectedBrand)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { availability: 'true', storeId: selectedStore },
        });
        setPhonesData(response.data);
      } catch (error: any) {
        notifyError(`Failed to load phones for brand '${selectedBrand}'`, { title: 'Error' });
        setPhonesData(null);
      } finally {
        setLoading(false);
      }
    };
    fetchPhonesData();
  }, [accessToken, selectedBrand, selectedStore]);

  const handleShowDetails = () => {
    setIsModalVisible(true);
  };

  const handleCloseModal = () => {
    setIsModalVisible(false);
  };

  const handleClearFilters = () => {
    setSelectedBrand(undefined);
    setSelectedStore(undefined);
  };

  if (!selectedBrand) {
    return (
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm overflow-hidden mb-6 border border-gray-100 dark:border-gray-800">
        <View className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Phones by Brand</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
            Select a brand to view available phones
          </Text>
          <View className="flex-row mt-4 gap-3">
            <View className="flex-1">
              <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
            </View>
            <View className="flex-1">
              <StoreSelector selectedStoreId={selectedStore} onSelectStore={setSelectedStore} />
            </View>
          </View>
        </View>
        <View className="px-6 py-8 items-center">
          <Text className="text-gray-500 dark:text-gray-400 text-center">Please select a brand</Text>
        </View>
      </View>
    );
  }

  if (loading) return <CardSkeleton />;



  if (!phonesData || phonesData.phones.length === 0) {
    return (
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm overflow-hidden mb-6 border border-gray-100 dark:border-gray-800">
        <View className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Phones by Brand</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
            No phones available for {selectedBrand}
            {selectedStore ? ` in store ${selectedStore}` : ''}
          </Text>
          <View className="flex-row mt-4 gap-3">
            <View className="flex-1">
              <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
            </View>
            <View className="flex-1">
              <StoreSelector selectedStoreId={selectedStore} onSelectStore={setSelectedStore} />
            </View>
          </View>
        </View>
        <View className="px-6 py-8 items-center">
          <Text className="text-gray-500 dark:text-gray-400 text-center">No phones data available</Text>
        </View>
      </View>
    );
  }

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const labels = phonesData.phones.map(p => p.model.slice(0, 15)); // Truncate for chart readability
  const data = phonesData.phones.map(p => p.totalStock);
  const totalStock = phonesData.phones.reduce((acc, p) => acc + p.totalStock, 0);
  const totalModels = phonesData.phones.length;
  const exportRows = phonesData.phones.map((phone) => ({
    brand: phone.brand,
    model: phone.model,
    storeName: phone.store.name,
    totalStock: phone.totalStock,
    basePrice: phone.basePrice,
    availability: phone.availability ? 'Available' : 'Unavailable',
    variantCount: phone.variants.length,
    selectedBrand: selectedBrand || '',
    selectedStoreId: selectedStore || '',
  }));

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(59, 130, 246, ${opacity})` : `rgba(37, 99, 235, ${opacity})`),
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
    <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm overflow-hidden mb-6 border border-gray-100 dark:border-gray-800">
      <View className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-between items-start">
          <View>
            <Text className="text-2xl font-bold text-gray-900 dark:text-white">Phones by Brand</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
              Available phones for {selectedBrand}
              {selectedStore ? ` in store ${selectedStore}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={handleClearFilters}
            className={`px-4 py-2 rounded-xl shadow-sm ${
              selectedBrand || selectedStore ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-gray-200 dark:bg-gray-700'
            }`}
            accessibilityLabel="Clear brand and store filters"
          >
            <Text
              className={`text-sm font-semibold ${
                selectedBrand || selectedStore ? 'text-white' : 'text-gray-700 dark:text-gray-300'
              }`}
            >
              Clear Filters
            </Text>
          </Pressable>
        </View>
        <View className="flex-row mt-4 gap-3">
          <View className="flex-1">
            <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
          </View>
          <View className="flex-1">
            <StoreSelector selectedStoreId={selectedStore} onSelectStore={setSelectedStore} />
          </View>
        </View>
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export Inventory"
            endpoint="/salesAnalytics/export"
            filters={{ reportType: 'INVENTORY_STATS', rows: exportRows }}
            fullWidth
            title="Export New Phone Inventory"
            description="Exports the current new phone inventory view for the selected brand and store."
          />
        </View>
      </View>

      <Modal animationType="slide" transparent={true} visible={isModalVisible} onRequestClose={handleCloseModal}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[80%] shadow-lg">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-5">Phone Details</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {phonesData.phones.map((phone, index) => (
                <View
                  key={index}
                  className="bg-gray-50 dark:bg-gray-800/70 rounded-xl p-4 border border-gray-100 dark:border-gray-700 shadow-sm mb-3"
                >
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-1">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">{phone.model}</Text>
                      <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">Store: {phone.store.name}</Text>
                    </View>
                    <Text className="text-lg font-bold text-blue-600 dark:text-blue-400">{phone.totalStock} units</Text>
                  </View>
                  <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-3">
                    <View
                      className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
                      style={{ width: `${(phone.totalStock / Math.max(...data, 1)) * 100}%` }}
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
                        <Text className="text-sm font-semibold text-blue-600 dark:text-blue-400">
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
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Added by: {phone.addedBy.name}</Text>
                </View>
              ))}
            </ScrollView>
            <Button title="Close" size="small" variant="danger" onPress={handleCloseModal} />
          </View>
        </View>
      </Modal>

      <View className="px-6 py-5 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800">
        <View className="flex-row justify-between gap-4">
          <View className="flex-1 bg-white dark:bg-gray-900/70 rounded-xl p-4 border border-blue-100 dark:border-gray-700 shadow-sm">
            <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
              Total Stock
            </Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white">{totalStock}</Text>
          </View>
          <View className="flex-1 bg-white dark:bg-gray-900/70 rounded-xl p-4 border border-indigo-100 dark:border-gray-700 shadow-sm">
            <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
              Total Models
            </Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white">{totalModels}</Text>
          </View>
        </View>
      </View>

      <View className="px-6 py-5 bg-gray-50 dark:bg-gray-800/50">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-lg font-bold text-gray-900 dark:text-white">Stock Levels</Text>
          <View className="bg-blue-100 dark:bg-blue-900 px-3.5 py-1.5 rounded-full shadow-sm">
            <Text className="text-xs font-semibold text-blue-700 dark:text-blue-300">Brand View</Text>
          </View>
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm px-2">
          {data.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart
                yAxisLabel=""
                data={{
                  labels: labels.map(label => (label.length > 10 ? label.slice(0, 10) + '…' : label)),
                  datasets: [{ data }],
                }}
                width={Math.max(screenWidth, labels.length * 80)} // expands dynamically for readability
                height={260}
                yAxisSuffix=" u"
                fromZero
                showValuesOnTopOfBars
                withInnerLines
                chartConfig={{
                  backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
                  backgroundGradientTo: isDark ? '#111827' : '#ffffff',
                  decimalPlaces: 0,
                  barPercentage: 0.6,
                  color: (opacity = 1) => (isDark ? `rgba(59,130,246,${opacity})` : `rgba(37,99,235,${opacity})`),
                  labelColor: (opacity = 1) => (isDark ? `rgba(209,213,219,${opacity})` : `rgba(55,65,81,${opacity})`),
                  style: { borderRadius: 16 },
                  propsForBackgroundLines: {
                    strokeDasharray: '',
                    stroke: isDark ? '#374151' : '#E5E7EB',
                    strokeWidth: 1,
                  },
                  propsForLabels: {
                    fontSize: 10,
                    rotation: Platform.OS === 'ios' ? 0 : 45,
                  },
                }}
                style={{
                  marginVertical: 12,
                  borderRadius: 16,
                  paddingRight: 16,
                  marginLeft: 8,
                }}
                verticalLabelRotation={45}
                segments={5}
              />
            </ScrollView>
          ) : (
            <View className="h-[240px] items-center justify-center">
              <Text className="text-gray-400 dark:text-gray-500">No phones data available</Text>
            </View>
          )}
        </View>
      </View>

      <View className="px-6 py-5">
        <Pressable
          onPress={handleShowDetails}
          className="flex-row items-center justify-between mb-4"
          accessibilityLabel="Show phone details"
        >
          <Text className="text-lg font-bold text-gray-900 dark:text-white">Phone Details</Text>
          <Text className="text-sm font-medium text-blue-600 dark:text-blue-400">Show Details</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default PhonesByBrand;
export { PhonesByBrand };
