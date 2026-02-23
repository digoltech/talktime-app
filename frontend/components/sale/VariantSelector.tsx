import { useState, useEffect } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Pressable, Modal, FlatList } from 'react-native';
import { notifyError } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { InventoryType } from '@/types/sale.types';

interface VariantSelectorProps {
  isDark: boolean;
  selectedInventoryId: string;
  selectedPhoneVariantId?: string;
  selectedInventoryType: InventoryType | '';
  onSelect: (phoneVariantId: string) => void | void;
}

interface VariantItem {
  id: number;
  name: string;
  stock: number;
  price: number;
}

export const VariantSelector = ({
  isDark,
  onSelect,
  selectedInventoryId,
  selectedInventoryType,
  selectedPhoneVariantId,
}: VariantSelectorProps) => {
  const [variants, setVariants] = useState<VariantItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const { accessToken } = useAuth();

  // Debug: Log props and state
  console.log('VariantSelector State:', {
    modalVisible,
    selectedInventoryId,
    selectedInventoryType,
    selectedPhoneVariantId,
  });

  const fetchVariants = async (newPhoneId: number) => {
    setLoading(true);
    try {
      console.log(`Fetching variants for newPhoneId: ${newPhoneId}`);
      const response = await api.get(`/newPhones/variants/${newPhoneId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      console.log('Variants API Response:', JSON.stringify(response.data, null, 2));

      const variantsData = response.data.variants || [];
      if (!Array.isArray(variantsData)) {
        throw new Error('Variants response is not an array');
      }

      setVariants(
        variantsData.map((v: any) => ({
          id: v.id,
          name: `${v.ram || ''} ${v.storage || ''} ${v.color || ''}`.trim() || 'Unknown Variant',
          price: v.price || 0,
          stock: v.stock || 0,
        })),
      );
    } catch (error: any) {
      console.error('Error fetching variants:', error.message, error.stack);
      notifyError(error.message || 'Failed to load phone variants', { title: 'Error' });
      setVariants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedInventoryType === InventoryType.OLD_PHONE && selectedInventoryId) {
      fetchVariants(Number(selectedInventoryId));
    }
  }, [selectedInventoryId]);

  const selectedVariant = variants.find(v => v.id.toString() === selectedPhoneVariantId);

  return selectedInventoryType === InventoryType.OLD_PHONE && selectedInventoryId ? (
    <View>
      <Pressable
        className="border border-gray-300 dark:border-gray-600 rounded-xl p-4 bg-gray-50 dark:bg-gray-800 mt-4"
        onPress={() => {
          if (selectedInventoryId) {
            fetchVariants(Number(selectedInventoryId));
            setModalVisible(true);
          }
        }}
      >
        <Text
          className={`text-base ${
            selectedPhoneVariantId ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          {selectedVariant
            ? `${selectedVariant.name} (₹${selectedVariant.price.toLocaleString()})`
            : 'Select Phone Variant'}
        </Text>
      </Pressable>
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 h-3/4">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-semibold text-gray-900 dark:text-white">Select Phone Variant</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>
            <FlatList
              data={variants}
              keyExtractor={item => item.id.toString()}
              renderItem={({ item }) => (
                <Pressable
                  className="p-4 border-b border-gray-200 dark:border-gray-700"
                  onPress={() => {
                    onSelect(item.id.toString());
                    setModalVisible(false);
                  }}
                >
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{item.name}</Text>
                  <Text className="text-sm text-gray-500 dark:text-gray-400">Stock: {item.stock}</Text>
                  <Text className="text-sm text-gray-500 dark:text-gray-400">
                    Price: ₹{item.price.toLocaleString()}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <ListSkeleton rows={3} />
                ) : (
                  <Text className="text-gray-500 dark:text-gray-400 text-center">No variants found</Text>
                )
              }
              refreshing={loading}
              onRefresh={() => selectedInventoryId && fetchVariants(Number(selectedInventoryId))}
            />
          </View>
        </View>
      </Modal>
    </View>
  ) : null;
};
