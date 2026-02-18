import { useState } from 'react';
import { useColorScheme } from 'nativewind';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text, FlatList, Pressable, TextInput, Modal } from 'react-native';

interface Brand {
  id: string;
  name: string;
}

interface BrandSelectorProps {
  selectedBrand?: string;
  onSelectBrand: (brand: string) => void;
}

const brands: Brand[] = [
  { id: '1', name: 'Apple' },
  { id: '2', name: 'Samsung' },
  { id: '3', name: 'Xiaomi' },
  { id: '4', name: 'Redmi' },
  { id: '5', name: 'OnePlus' },
  { id: '6', name: 'Google' },
  { id: '7', name: 'Oppo' },
  { id: '8', name: 'Vivo' },
  { id: '9', name: 'Huawei' },
  { id: '10', name: 'Realme' },
  { id: '11', name: 'Motorola' },
  { id: '12', name: 'Nokia' },
  { id: '13', name: 'Sony' },
  { id: '14', name: 'LG' },
  { id: '15', name: 'Poco' },
  { id: '16', name: 'Infinix' },
  { id: '17', name: 'Tecno' },
  { id: '18', name: 'Honor' },
  { id: '19', name: 'Nothing' },
  { id: '20', name: 'Lava' },
  { id: '21', name: 'iQOO' },
  { id: '22', name: 'Lenovo' },
  { id: '23', name: 'Asus' },
  { id: '24', name: 'I Kall' },
  { id: '25', name: 'Micromax' },
  { id: '26', name: 'Saregama' },
  { id: '27', name: 'Alcatel' },
  { id: '28', name: 'BlackBerry' },
  { id: '29', name: 'Panasonic' },
];

const BrandSelector: React.FC<BrandSelectorProps> = ({ onSelectBrand, selectedBrand }) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredBrands, setFilteredBrands] = useState<Brand[]>(brands);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    const filtered = brands.filter(brand => brand.name.toLowerCase().includes(query.toLowerCase()));
    setFilteredBrands(filtered);
  };

  const renderItem = ({ item }: { item: Brand }) => (
    <Pressable
      onPress={() => {
        onSelectBrand(item.name);
        setModalVisible(false);
      }}
      className={`px-5 py-4 border-b border-gray-100 dark:border-gray-800 ${isDark ? 'bg-gray-900' : 'bg-white'} ${
        selectedBrand === item.name ? 'bg-blue-50 dark:bg-blue-900' : ''
      }`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.name}</Text>
        </View>
        {selectedBrand === item.name && <FontAwesome name="check" size={16} color="#10B981" />}
      </View>
    </Pressable>
  );

  const selectedBrandObj = brands.find(brand => brand.name === selectedBrand);

  return (
    <View className="flex-1">
      <Pressable
        onPress={() => setModalVisible(true)}
        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 focus:border-primary"
        accessibilityLabel="Select a brand"
      >
        <Text className="text-gray-900 dark:text-white">
          {selectedBrandObj ? selectedBrandObj.name : 'Select Brand'}
        </Text>
      </Pressable>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 max-h-[70%]">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">Select Brand</Text>
              <Pressable onPress={() => setModalVisible(false)} accessibilityLabel="Close brand selector">
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            <View className="mb-4">
              <TextInput
                className="border border-gray-300 dark:border-gray-700 rounded-xl p-3 text-gray-900 dark:text-white bg-gray-50 dark:bg-gray-800"
                placeholder="Search brands..."
                placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
                value={searchQuery}
                onChangeText={handleSearch}
                accessibilityLabel="Search for a brand"
              />
            </View>

            <FlatList
              data={filteredBrands}
              keyExtractor={item => item.id}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 20 }}
              ListEmptyComponent={
                <View className="p-4">
                  <Text className="text-gray-500 dark:text-gray-400 text-center">No brands found</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

export { BrandSelector };
