import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import React, { useState, useEffect } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text, FlatList, Pressable, ActivityIndicator, Modal } from 'react-native';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';

const fallbackStores = [
  { address: 'SHOP NO. 10-11, COMMERCE CENTER, GOPAL CROSSING', city: 'Anand', id: '1', name: 'Anand' },
  {
    address: 'FF 101, Tulip Complex, Near Ambedkar Circle, Race Course Road, Alkapuri',
    city: 'Vadodara',
    id: '2',
    name: 'Alkapuri - Head Office',
  },
  {
    address: '102-GF, Tulip Complex, Near Ambedkar Circle',
    city: 'Vadodara',
    id: '3',
    name: 'Alkapuri - Vivo Exclusive Store',
  },
  { address: 'Shivalay Complex, Vasna Road', city: 'Vadodara', id: '4', name: 'Vasna' },
  { address: 'Vimalnath Complex, Subhanpura Road', city: 'Vadodara', id: '5', name: 'Subhanpura' },
  { address: 'Jay Satyanarayan Society, Gorwa Refinery Road', city: 'Vadodara', id: '6', name: 'Gorwa' },
  { address: 'Ayesha Complex, Tandalja', city: 'Vadodara', id: '7', name: 'Tandalja' },
  { address: 'Ayesha Complex, Tandalja', city: 'Vadodara', id: '8', name: 'Vivo Store - Tandalja' },
  { address: 'Pani Tanki Road, Karelibagh', city: 'Vadodara', id: '9', name: 'Karelibaug' },
  { address: 'Rutukalash Complex, Tulsidham Char Rasta', city: 'Vadodara', id: '10', name: 'Tulsidham' },
  { address: 'Vrundavan Plaza, Dabhoi - Waghodia Ring Road', city: 'Vadodara', id: '11', name: 'Waghodiya' },
  { address: 'Saroj Nagar, Alwa Naka, Manjalpur', city: 'Vadodara', id: '12', name: 'Manjalpur' },
  { address: 'Main Bazar, Padra', city: 'Padra', id: '13', name: 'Padra' },
  { address: 'Shriram Complex, Bus Stand Road', city: 'Godhra', id: '14', name: 'Godhra' },
  { address: 'Opp. Public Hospital, Main Bazar Road', city: 'Bodeli', id: '15', name: 'Bodeli' },
];

interface Store {
  id: string;
  name: string;
  city: string;
  state?: string;
  address: string;
  pinCode?: string;
  country?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface StoreSelectorProps {
  selectedStoreId?: string;
  onSelectStore: (storeId: string) => void;
  disabled?: boolean;
  defaultStoreName?: string; // Optional prop to display store name
}

const StoreSelector: React.FC<StoreSelectorProps> = ({
  onSelectStore,
  selectedStoreId,
  disabled,
  defaultStoreName,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { accessToken } = useAuth();

  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    const fetchStores = async () => {
      setLoading(true);
      try {
        const res = await api.get('/stores', {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { limit: 30 },
        });

        if (res.data?.stores && Array.isArray(res.data.stores)) {
          setStores(res.data.stores);
          setUsingFallback(false);
        } else {
          throw new Error('Invalid response format');
        }
      } catch (err) {
        console.error('Error fetching stores:', err);
        Toast.show({
          text1: 'Offline Mode',
          text2: 'Using fallback store data due to network error',
          type: 'info',
        });
        setStores(fallbackStores);
        setUsingFallback(true);
      } finally {
        setLoading(false);
      }
    };

    fetchStores();
  }, [accessToken]);

  const renderItem = ({ item }: { item: Store }) => (
    <Pressable
      onPress={() => {
        if (!disabled) {
          onSelectStore(item.id);
          setModalVisible(false);
        }
      }}
      className={`px-5 py-4 border-b border-gray-100 dark:border-gray-800 ${isDark ? 'bg-gray-900' : 'bg-white'} ${
        selectedStoreId === item.id ? 'bg-blue-50 dark:bg-blue-900' : ''
      } ${disabled ? 'opacity-50' : ''}`}
      disabled={disabled}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.id}</Text>
          <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.name}</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{item.address}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{item.city}</Text>
        </View>
        {selectedStoreId === item.id && <FontAwesome name="check" size={16} color="#10B981" />}
      </View>
    </Pressable>
  );

  const selectedStore = stores.find(store => store.id === selectedStoreId);

  return (
    <View className="flex-1">
      <Pressable
        onPress={() => {
          if (!disabled) {
            setModalVisible(true);
          }
        }}
        className={`w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 focus:border-primary ${
          disabled ? 'opacity-50' : ''
        }`}
        disabled={disabled}
      >
        <Text className="text-gray-900 dark:text-white">
          {selectedStore
            ? `${selectedStore.id} - ${selectedStore.name} - ${selectedStore.city}`
            : defaultStoreName
            ? `${selectedStoreId} - ${defaultStoreName}`
            : 'Select Store'}
        </Text>
        {usingFallback && (
          <Text className="text-yellow-600 dark:text-yellow-400 text-xs mt-1">Using offline fallback data</Text>
        )}
      </Pressable>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible && !disabled} // Prevent modal from opening if disabled
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">Select Store</Text>
              <Pressable onPress={() => setModalVisible(false)} disabled={disabled}>
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            {loading ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" color="#10B981" />
                <Text className="text-gray-500 dark:text-gray-400 mt-2">Loading stores...</Text>
              </View>
            ) : (
              <FlatList
                data={stores}
                keyExtractor={item => item.id}
                renderItem={renderItem}
                contentContainerStyle={{ paddingBottom: 20 }}
                ListEmptyComponent={
                  <View className="p-4">
                    <Text className="text-gray-500 dark:text-gray-400 text-center">No stores available</Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

export { StoreSelector };
