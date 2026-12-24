import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { View, Text, Pressable, TextInput } from 'react-native';

import type { SaleLineItem } from '@/types/sale.types';

import { notifyError } from '@/lib/toast';
import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { InventoryType } from '@/types/sale.types';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';

import { useEventCallback } from '../../hooks/useEventCallback';

interface BillItemPickerProps {
  selectedKeys: string[];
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

export const BillItemPicker = ({ onAddItems, selectedKeys, selectedType, setSelectedType }: BillItemPickerProps) => {
  const { accessToken, role } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<RawInventoryItem[]>([]);

  const fetchInventories = async (type: InventoryType) => {
    setLoading(true);
    try {
      const endpoint = type === InventoryType.OLD_PHONE ? '/oldPhones' : '/newPhones';
      // Non-admins only see stock of their own store
      let storeId: number | undefined;
      if (role !== 'ADMIN') {
        const { data: body } = await api.get('/users/me', { headers: { Authorization: `Bearer ${accessToken}` } });
        const me = body?.data?.user ?? body?.data ?? body?.user ?? body;
        storeId = me?.storeId ?? me?.store?.id;
        if (!storeId) throw new Error('Your store could not be found');
      }
      const res = await api.get(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params:
          type === InventoryType.OLD_PHONE
            ? {
                limit: 30,
                page: 1,
                search,
                storeId,
              }
            : { limit: 15, page: 1, search, storeId },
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

      // Load colours, prices and stock for each new phone
      if (type === InventoryType.NEW_PHONE) {
        items = await Promise.all(
          items.map(async item => {
            if ((item as any).variants?.length) return item;
            const detail = await api
              .get(`/newPhones/${item.id}`, { headers: { Authorization: `Bearer ${accessToken}` } })
              .catch(() => null);
            return { ...item, ...detail?.data?.newPhone };
          }),
        );
      }

      setData(items);
    } catch (e: any) {
      notifyError(e.message || 'Failed to load inventory', { title: 'Error' });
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

  const toLineItem = (it: RawInventoryItem, variant?: any): Omit<SaleLineItem, 'quantity'> => {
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
    const price = variant ? Number(variant.price) : unitFinalPurchasePrice;
    return {
      id: String(it.id),
      name: variant ? `${name} · ${variant.ram}/${variant.storage} · ${variant.color}` : name,
      phoneVariantId: variant?.id ?? null,
      purchaseStatus: it.purchaseStatus ?? null,
      stock: variant?.stock ?? it.stock ?? it.totalStock ?? null,
      storeId: it.store?.id ?? it.storeId ?? null,
      storeName: it.store?.name ?? it.storeName ?? null,
      type: selectedType as InventoryType,
      unitFinalPurchasePrice: price,
      unitSalePrice: selectedType === InventoryType.NEW_PHONE ? price : undefined,
    };
  };

  // "8GB/128GB · Black", from the variant or else the phone's own details
  const specs = (it: any, v?: any) =>
    [
      [v?.ram ?? it.baseRam ?? it.ram, v?.storage ?? it.baseStorage ?? it.storage].filter(Boolean).join('/'),
      v?.color ?? it.baseColor ?? it.color,
    ]
      .filter(Boolean)
      .join(' · ');

  const types = [
    { label: 'New phone', value: InventoryType.NEW_PHONE },
    { label: 'Old phone', value: InventoryType.OLD_PHONE },
  ];

  return (
    <View>
      <View className="flex-row justify-between mb-3">
        {types.map(t => (
          <Pressable
            key={t.label}
            onPress={() => {
              setData([]);
              setSelectedType(t.value);
            }}
            className={`w-[48.5%] h-10 rounded-full items-center justify-center ${selectedType === t.value ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
          >
            <Text
              className={`text-[13px] font-bold ${selectedType === t.value ? 'text-white' : 'text-[#15121F] dark:text-white'}`}
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="h-12 flex-row items-center px-4 mb-3 rounded-full bg-white dark:bg-gray-900">
        <Feather name="search" size={19} color="#6B6780" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search phone"
          placeholderTextColor="#8A869E"
          className="flex-1 ml-3 text-[15px] text-[#15121F] dark:text-white"
        />
      </View>
      {!!selectedType && (loading || !data.length) && (
        <Text className="py-3 text-center text-[#6B6780]">{loading ? 'Loading…' : 'No phones found'}</Text>
      )}
      {!!selectedType &&
        !loading &&
        data.map(it => {
          const variants: any[] = (selectedType === InventoryType.NEW_PHONE && (it as any).variants) || [];
          const options = variants.length ? variants : [undefined];
          return (
            <View key={it.id} className="p-3 mb-3 rounded-3xl bg-white dark:bg-gray-900">
              <View className="flex-row items-center mb-2">
                <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#F3F2F8] dark:bg-gray-800">
                  <Feather name="smartphone" size={19} color="#15121F" />
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                    {`${it.brand || ''} ${it.model || ''}`.trim()}
                  </Text>
                  <Text className="text-[13px] text-[#6B6780]">{it.brand} · pick one</Text>
                </View>
              </View>
              {options.map(v => {
                const item = toLineItem(it, v);
                const on = selectedKeys.includes(`${item.id}:${item.phoneVariantId}`);
                const old = it as any;
                const blocked =
                  selectedType === InventoryType.OLD_PHONE
                    ? old.purchaseStatus !== 'APPROVED'
                      ? 'Waiting for price approval'
                      : !(Number(old.finalPurchasePrice) > 0)
                        ? 'Price not set'
                        : old.isPurchased === false
                          ? 'Purchase not completed'
                          : ''
                    : '';
                const soldOut = v ? v.stock <= 0 : !!blocked;
                return (
                  <Pressable
                    key={v?.id ?? 'base'}
                    disabled={soldOut && !blocked}
                    onPress={() => {
                      // Not ready to bill: open the phone so it can be completed
                      if (blocked) return router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${it.id}`);
                      // One option per phone: drop the other one first
                      const other = selectedKeys.find(k => k.startsWith(`${item.id}:`));
                      if (other && !on) onAddItems([item]);
                      onAddItems([item]);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: soldOut }}
                    className={`flex-row items-center p-3 mb-2 rounded-2xl border-2 ${on ? 'border-[#5B4BFF] bg-[#EEECFF] dark:bg-gray-800' : 'border-[#F0EFF5] dark:border-gray-700'} ${soldOut ? 'opacity-40' : ''}`}
                  >
                    <Feather name={on ? 'check-circle' : 'circle'} size={20} color={on ? '#5B4BFF' : '#C3C0D0'} />
                    <View className="flex-1 mx-3">
                      <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                        {specs(it, v) || 'Standard'}
                      </Text>
                      {(!!blocked || item.stock != null) && (
                        <Text className="text-[13px] text-[#6B6780]">
                          {(blocked && `${blocked} · tap to open`) ||
                            (soldOut ? 'Out of stock' : item.stock === 1 ? 'Last 1' : `${item.stock} in stock`)}
                        </Text>
                      )}
                    </View>
                    <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                      ₹{item.unitFinalPurchasePrice.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
    </View>
  );
};
