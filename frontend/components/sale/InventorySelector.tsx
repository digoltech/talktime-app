import { useEffect, useState } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Pressable, Modal, FlatList, TextInput } from 'react-native';

import type { SaleLineItem } from '@/types/sale.types';

import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { InventoryType } from '@/types/sale.types';
import { notifyError, notifyInfo } from '@/lib/toast';
import { mapApiError } from '@/lib/errors/mapApiError';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

import { useEventCallback } from '../../hooks/useEventCallback';

interface InventorySelectorProps {
  isDark: boolean;
  selectedType: InventoryType | '';
  setSelectedType: (t: InventoryType | '') => void;
  onAddItems: (items: Omit<SaleLineItem, 'quantity'>[]) => void; // multi-add
}

interface RawInventoryItem {
  id: number;
  ram?: string;
  name?: string;
  brand?: string;
  model?: string;
  color?: string;
  stock?: number;
  price?: number;
  storage?: string;
  storeId?: number;
  basePrice?: number;
  storeName?: string;
  totalStock?: number;
  purchaseStatus?: string;
  finalPurchasePrice?: number;
  store?: { id?: number; name?: string };
}

export const InventorySelector = ({ isDark, onAddItems, selectedType, setSelectedType }: InventorySelectorProps) => {
  const { accessToken } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<RawInventoryItem[]>([]);
  const [picked, setPicked] = useState<Record<string, RawInventoryItem>>({});

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 400,
    minLength: 2,
    onDebouncedChange: setSearch,
  });

  const fetchInventories = async (type: InventoryType) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const endpoint = type === InventoryType.OLD_PHONE ? '/oldPhones' : '/newPhones';
      const res = await api.get(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params:
          type === InventoryType.OLD_PHONE
            ? {
                isPurchased: 'true',
                limit: 30,
                page: 1,
                purchaseStatus: 'APPROVED',
                search: search || undefined,
              }
            : { limit: 30, page: 1, search: search || undefined },
      });

      let items: RawInventoryItem[] = [];
      const body = res.data;
      if (Array.isArray(body)) items = body as any;
      else if (body?.oldPhones) items = body.oldPhones;
      else if (body?.newPhones) items = body.newPhones;
      else if (body?.data) items = body.data;
      else if (body?.results) items = body.results;
      else if (body?.items) items = body.items;
      else throw new Error('Unexpected response structure for inventory list');

      setData(
        type === InventoryType.OLD_PHONE
          ? items.filter(item => Number(item.finalPurchasePrice || 0) > 0 && item.purchaseStatus === 'APPROVED')
          : items,
      );
    } catch (e: any) {
      const mapped = mapApiError(e, { action: 'Load inventory' });
      setErrorMessage(mapped.message);
      notifyError(mapped.message, { title: 'Error' });
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventoriesEvent = useEventCallback((...args: Parameters<typeof fetchInventories>) =>
    fetchInventories(...args),
  );
  useEffect(() => {
    return scheduleAfterRender(() => {
      if (selectedType) fetchInventoriesEvent(selectedType);
    });
  }, [selectedType, search, fetchInventoriesEvent]);

  const togglePick = (it: RawInventoryItem) => {
    setPicked(curr => {
      const id = String(it.id);
      const copy = { ...curr };
      if (copy[id]) delete copy[id];
      else copy[id] = it;
      return copy;
    });
  };

  const toLineItem = (it: RawInventoryItem): Omit<SaleLineItem, 'quantity'> => {
    const name =
      selectedType === InventoryType.OLD_PHONE
        ? `${it.brand || ''} ${it.model || ''} ${it.color || ''} ${it.storage || ''} ${it.ram || ''}`
            .replace(/\s+/g, ' ')
            .trim()
        : `${it.brand || ''} ${it.model || ''}`.replace(/\s+/g, ' ').trim() || it.name || 'Unknown';
    const unitFinalPurchasePrice =
      selectedType === InventoryType.OLD_PHONE
        ? Number(it.finalPurchasePrice || 0)
        : Number((it as any).basePrice || (it as any).price || it.finalPurchasePrice || 0);
    return {
      id: String(it.id),
      name,
      phoneVariantId: null,
      purchaseStatus: it.purchaseStatus ?? null,
      stock: it.stock ?? it.totalStock ?? null,
      storeId: it.store?.id ?? it.storeId ?? null,
      storeName: it.store?.name ?? it.storeName ?? null,
      type: selectedType as InventoryType,
      unitFinalPurchasePrice,
      unitSalePrice: selectedType === InventoryType.NEW_PHONE ? unitFinalPurchasePrice : undefined,
    };
  };

  return (
    <View>
      <View className="flex-row mb-4">
        {[InventoryType.OLD_PHONE, InventoryType.NEW_PHONE].map(type => (
          <Pressable
            key={type}
            className={`flex-1 p-4 border-2 rounded-xl mx-2 ${
              selectedType === type
                ? 'bg-primary border-primary'
                : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
            }`}
            onPress={() => {
              setSelectedType(type);
              setPicked({});
              resetSearch('');
              setData([]);
            }}
          >
            <Text
              className={`text-center font-semibold ${
                selectedType === type ? 'text-white' : 'text-gray-700 dark:text-gray-300'
              }`}
            >
              {type.replace('_', ' ')}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        className="border border-gray-300 dark:border-gray-600 rounded-xl p-4 bg-gray-50 dark:bg-gray-800"
        onPress={() => {
          if (!selectedType) {
            notifyError('Please select an inventory type first', { title: 'Error' });
            return;
          }
          setModalVisible(true);
        }}
      >
        <Text
          className={`text-base ${
            Object.keys(picked).length ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          {Object.keys(picked).length ? `${Object.keys(picked).length} item(s) selected` : 'Select Inventory (multi)'}
        </Text>
      </Pressable>

      {/* Selected preview list */}
      {Object.keys(picked).length > 0 && (
        <View className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-900">
          {Object.values(picked).map(it => (
            <View
              key={it.id}
              className="flex-row justify-between items-center py-2 border-b border-gray-100 dark:border-gray-800"
            >
              <Text className="flex-1 text-gray-900 dark:text-white mr-3" numberOfLines={1}>
                {toLineItem(it).name}
              </Text>
              <Text className="text-gray-600 dark:text-gray-300 mr-3">
                ₹{(toLineItem(it).unitFinalPurchasePrice || 0).toLocaleString()}
              </Text>
              <Pressable onPress={() => togglePick(it)}>
                <Text className="text-red-500 font-semibold">Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {/* Modal */}
      <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 h-3/4">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-semibold text-gray-900 dark:text-white">Select Inventory</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            <TextInput
              className="border border-gray-300 dark:border-gray-600 rounded-xl p-3 mb-4 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              placeholder="Search inventory..."
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              value={searchInput}
              onChangeText={handleSearchInput}
              autoCorrect={false}
              autoCapitalize="none"
            />

            {loading && !data.length ? (
              <ListSkeleton rows={4} showSearch={false} />
            ) : errorMessage && !data.length ? (
              <EmptyStateCard
                actionLabel="Retry"
                description={errorMessage}
                icon="alert-circle"
                iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
                iconColor="#D93025"
                onAction={() => selectedType && void fetchInventories(selectedType)}
                title="Could not load inventory"
              />
            ) : (
              <FlatList
                data={data}
                keyExtractor={it => String(it.id)}
                refreshing={loading}
                onRefresh={() => selectedType && fetchInventories(selectedType)}
                ListEmptyComponent={
                  <EmptyStateCard
                    actionLabel={search ? 'Clear search' : undefined}
                    description={search ? 'Try a different search term.' : 'No inventory items match this category.'}
                    icon="box"
                    onAction={search ? () => resetSearch('') : undefined}
                    title="No items found"
                  />
                }
                renderItem={({ item }) => {
                  const id = String(item.id);
                  const pickedNow = !!picked[id];
                  const line = toLineItem(item);
                  return (
                    <Pressable
                      className={`p-4 border-b border-gray-200 dark:border-gray-700 ${
                        pickedNow ? 'bg-emerald-50/60 dark:bg-emerald-900/10' : ''
                      }`}
                      onPress={() => togglePick(item)}
                    >
                      <Text className="text-base font-semibold text-gray-900 dark:text-white" numberOfLines={1}>
                        {line.name}
                      </Text>
                      {line.storeName ? (
                        <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          Store: {line.storeId} - {line.storeName}
                        </Text>
                      ) : null}
                      <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                        {line.type === InventoryType.NEW_PHONE ? 'Base Price' : 'Final Purchase'}: ₹
                        {line.unitFinalPurchasePrice.toLocaleString()}
                      </Text>
                      <View className="mt-2">
                        <Text
                          className={`px-2 py-1 self-start rounded-full text-xs ${
                            pickedNow
                              ? 'bg-emerald-600 text-white'
                              : 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                          }`}
                        >
                          {pickedNow ? 'Selected ✓' : 'Tap to select'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                }}
              />
            )}

            <View className="mt-4 flex-row justify-end">
              <Pressable
                className="px-4 py-3 rounded-xl bg-primary"
                onPress={() => {
                  const items = Object.values(picked).map(toLineItem);
                  if (!items.length) {
                    notifyInfo('No items selected');
                    return;
                  }
                  onAddItems(items);
                  setModalVisible(false);
                }}
              >
                <Text className="text-white font-semibold">Add Selected</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};
