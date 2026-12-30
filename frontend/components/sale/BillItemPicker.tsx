import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Modal, Pressable, TextInput, ScrollView } from 'react-native';

import type { SaleLineItem } from '@/types/sale.types';

import { notifyError } from '@/lib/toast';
import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { InventoryType } from '@/types/sale.types';
import { mapApiError } from '@/lib/errors/mapApiError';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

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

// Ek page pe kitne phone dikhenge
const PAGE_SIZE = 6;

// Jis phone ki image upload nahi hui (ya load nahi hui), uske liye dummy image
const PLACEHOLDER = require('@/assets/images/phone-placeholder.png');

const PhonePhoto = ({ uri }: { uri?: string }) => {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      source={uri && !failed ? { uri } : PLACEHOLDER}
      onError={() => setFailed(true)}
      resizeMode="contain"
      style={{ height: 120, width: '100%' }}
    />
  );
};

export const BillItemPicker = ({ onAddItems, selectedKeys, selectedType, setSelectedType }: BillItemPickerProps) => {
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [data, setData] = useState<RawInventoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const parsedAuthStoreId = authStoreId ? Number(authStoreId) || undefined : undefined;
  const resolvedStoreIdRef = useRef<number | undefined>(parsedAuthStoreId);
  // Jaldi jaldi page/search badalne pe purana response naye ko overwrite na kare
  const latestRequest = useRef(0);
  // Jis phone ke options (variants) popup me khule hain
  const [openPhone, setOpenPhone] = useState<RawInventoryItem | null>(null);

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 400,
    minLength: 2,
    onDebouncedChange: value => {
      setSearch(value);
      setPage(1);
    },
  });

  const fetchInventories = async (type: InventoryType) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setErrorMessage(null);
    try {
      const endpoint = type === InventoryType.OLD_PHONE ? '/oldPhones' : '/newPhones';
      // Non-admins only see stock of their own store
      let storeId: number | undefined;
      if (role !== 'ADMIN') {
        storeId = resolvedStoreIdRef.current ?? parsedAuthStoreId;
        if (!storeId) {
          const { data: body } = await api.get('/users/me', { headers: { Authorization: `Bearer ${accessToken}` } });
          const me = body?.data?.user ?? body?.data ?? body?.user ?? body;
          const fetchedStoreId = Number(me?.storeId ?? me?.store?.id);
          if (Number.isFinite(fetchedStoreId) && fetchedStoreId > 0) {
            storeId = fetchedStoreId;
            resolvedStoreIdRef.current = fetchedStoreId;
          }
        }
        if (!storeId) throw new Error('Your store could not be found');
      }
      const res = await api.get(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { limit: PAGE_SIZE, page, search: search || undefined, storeId },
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

      // Load colours, prices and stock for each new phone if variants weren't embedded
      if (type === InventoryType.NEW_PHONE) {
        items = await Promise.all(
          items.map(async item => {
            if (Array.isArray((item as any).variants)) return item;
            const detail = await api
              .get(`/newPhones/${item.id}`, { headers: { Authorization: `Bearer ${accessToken}` } })
              .catch(() => null);
            return { ...item, ...detail?.data?.newPhone };
          }),
        );
      }

      if (requestId !== latestRequest.current) return;
      setTotalPages(body?.totalPages ?? body?.pagination?.totalPages ?? 1);
      setData(items);
    } catch (e: any) {
      if (requestId !== latestRequest.current) return;
      const mapped = mapApiError(e, { action: 'Load inventory' });
      setErrorMessage(mapped.message);
      notifyError(mapped.message, { title: 'Error' });
      setData([]);
      setTotalPages(1);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  };

  const fetchInventoriesEvent = useEventCallback((...args: Parameters<typeof fetchInventories>) =>
    fetchInventories(...args),
  );
  useEffect(() => {
    return scheduleAfterRender(() => {
      if (selectedType) fetchInventoriesEvent(selectedType);
    });
  }, [selectedType, search, page, fetchInventoriesEvent]);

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

  const getOptions = (it: any) => {
    const variants: any[] = (selectedType === InventoryType.NEW_PHONE && it.variants) || [];
    return (variants.length ? variants : [undefined]).map(v => {
      const item = toLineItem(it, v);
      const blocked =
        selectedType === InventoryType.OLD_PHONE
          ? it.purchaseStatus !== 'APPROVED'
            ? 'Waiting for price approval'
            : !(Number(it.finalPurchasePrice) > 0)
              ? 'Price not set'
              : it.isPurchased === false
                ? 'Purchase not completed'
                : ''
          : '';
      return {
        blocked,
        color: (v?.color ?? it.baseColor ?? it.color) as string | undefined,
        item,
        on: selectedKeys.includes(`${item.id}:${item.phoneVariantId}`),
        soldOut: v ? v.stock <= 0 : !!blocked,
        v,
      };
    });
  };

  const choose = (it: RawInventoryItem, option: ReturnType<typeof getOptions>[number]) => {
    setOpenPhone(null);
    // Not ready to bill: open the phone so it can be completed
    if (option.blocked) return router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${it.id}`);
    // One option per phone: drop the other one first
    const other = selectedKeys.find(k => k.startsWith(`${option.item.id}:`));
    if (other && !option.on) onAddItems([option.item]);
    onAddItems([option.item]);
  };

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
              if (selectedType === t.value) return;
              setData([]);
              setPage(1);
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
          value={searchInput}
          onChangeText={handleSearchInput}
          placeholder="Search phone"
          placeholderTextColor="#8A869E"
          style={{ minWidth: 0 }}
          className="flex-1 ml-3 text-[15px] text-[#15121F] dark:text-white"
        />
        {!!searchInput && (
          <Pressable
            accessibilityLabel="Clear search"
            onPress={() => {
              resetSearch('');
              setPage(1);
            }}
            hitSlop={8}
          >
            <Feather name="x" size={17} color="#8A869E" />
          </Pressable>
        )}
      </View>
      {!!selectedType && loading && <CardSkeleton cards={2} />}
      {!!selectedType && !loading && errorMessage && !data.length && (
        <EmptyStateCard
          actionLabel="Retry"
          description={errorMessage}
          icon="alert-circle"
          iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
          iconColor="#D93025"
          onAction={() => void fetchInventories(selectedType)}
          title="Could not load phones"
        />
      )}
      {!!selectedType && !loading && !errorMessage && !data.length && (
        <EmptyStateCard
          actionLabel={search ? 'Clear search' : undefined}
          description={search ? 'No phones match your search query.' : 'No phones found in this category.'}
          icon="smartphone"
          onAction={
            search
              ? () => {
                  resetSearch('');
                  setPage(1);
                }
              : undefined
          }
          title="No phones found"
        />
      )}
      {!!selectedType && !loading && (
        <View className="flex-row flex-wrap justify-between">
          {data.map((it: any) => {
            const options = getOptions(it);
            const selected = options.find(o => o.on);
            const available = options.filter(o => !o.soldOut);
            const shown = selected ?? available[0] ?? options[0];
            const unavailable = !available.length;
            const colors = [...new Set(options.map(o => o.color).filter((c): c is string => !!c))];
            const prices = new Set(options.map(o => o.item.unitFinalPurchasePrice));
            const photo: string | undefined = it.basePhoto || it.spec?.photos?.[0] || it.photos?.[0];
            const stock = shown.item.stock;

            return (
              <Pressable
                key={it.id}
                disabled={unavailable && !shown.blocked}
                onPress={() => (options.length > 1 ? setOpenPhone(it) : choose(it, shown))}
                accessibilityRole="button"
                accessibilityState={{ disabled: unavailable, selected: !!selected }}
                className={`w-[48.5%] p-3 mb-3 rounded-3xl border-2 bg-white dark:bg-gray-900 ${selected ? 'border-[#5B4BFF]' : 'border-transparent'} ${unavailable ? 'opacity-40' : ''}`}
              >
                <PhonePhoto key={photo ?? 'dummy'} uri={photo} />
                {!!selected && (
                  <View className="absolute top-2 right-2">
                    <Feather name="check-circle" size={22} color="#5B4BFF" />
                  </View>
                )}
                <Text numberOfLines={1} className="mt-2 text-[15px] font-bold text-[#15121F] dark:text-white">
                  {it.brand}
                </Text>
                <Text numberOfLines={2} className="h-10 text-[13px] leading-5 text-[#6B6780]">
                  {[
                    it.model,
                    [shown.v?.ram ?? it.baseRam ?? it.ram, shown.v?.storage ?? it.baseStorage ?? it.storage]
                      .filter(Boolean)
                      .join('/'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text numberOfLines={1} className="h-5 text-[13px] text-[#6B6780]">
                  {selected ? selected.color : colors.join(', ')}
                </Text>
                <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                  ₹{shown.item.unitFinalPurchasePrice.toLocaleString('en-IN')}
                  {!selected && prices.size > 1 ? ' onwards' : ''}
                </Text>
                <Text numberOfLines={1} className="text-[12px] text-[#6B6780]">
                  {shown.blocked ||
                    (unavailable
                      ? 'Out of stock'
                      : options.length > 1 && !selected
                        ? `${options.length} options`
                        : stock == null
                          ? ' '
                          : stock === 1
                            ? 'Last 1'
                            : `${stock} in stock`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Modal visible={!!openPhone} transparent animationType="slide" onRequestClose={() => setOpenPhone(null)}>
        <View className="flex-1 justify-end">
          <Pressable
            accessibilityLabel="Close"
            className="absolute inset-0 bg-black/40"
            onPress={() => setOpenPhone(null)}
          />
          <View style={{ maxHeight: '70%' }} className="p-5 rounded-t-3xl bg-white dark:bg-gray-900">
            <Text className="mb-3 text-base font-bold text-[#15121F] dark:text-white">
              {`${openPhone?.brand || ''} ${openPhone?.model || ''}`.trim()}
            </Text>
            <ScrollView>
              {!!openPhone &&
                getOptions(openPhone).map(o => (
                  <Pressable
                    key={o.v?.id ?? 'base'}
                    disabled={o.soldOut}
                    onPress={() => choose(openPhone, o)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: o.on, disabled: o.soldOut }}
                    className={`flex-row items-center p-3 mb-2 rounded-2xl border-2 ${o.on ? 'border-[#5B4BFF] bg-[#EEECFF] dark:bg-gray-800' : 'border-[#F0EFF5] dark:border-gray-700'} ${o.soldOut ? 'opacity-40' : ''}`}
                  >
                    <Feather name={o.on ? 'check-circle' : 'circle'} size={20} color={o.on ? '#5B4BFF' : '#C3C0D0'} />
                    <View className="flex-1 mx-3">
                      <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                        {specs(openPhone, o.v) || 'Standard'}
                      </Text>
                      {o.item.stock != null && (
                        <Text className="text-[13px] text-[#6B6780]">
                          {o.soldOut ? 'Out of stock' : o.item.stock === 1 ? 'Last 1' : `${o.item.stock} in stock`}
                        </Text>
                      )}
                    </View>
                    <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">
                      ₹{o.item.unitFinalPurchasePrice.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {!!selectedType && !loading && totalPages > 1 && (
        <View className="flex-row items-center justify-between mt-1">
          <Pressable
            disabled={page <= 1}
            accessibilityRole="button"
            accessibilityLabel="Previous page"
            onPress={() => setPage(page - 1)}
            className={`w-[30%] h-10 rounded-full items-center justify-center bg-white dark:bg-gray-900 ${page <= 1 ? 'opacity-40' : ''}`}
          >
            <Text className="text-[13px] font-bold text-[#5B4BFF]">Previous</Text>
          </Pressable>
          <Text className="text-[13px] font-bold text-[#6B6780]">
            Page {page} of {totalPages}
          </Text>
          <Pressable
            disabled={page >= totalPages}
            accessibilityRole="button"
            accessibilityLabel="Next page"
            onPress={() => setPage(page + 1)}
            className={`w-[30%] h-10 rounded-full items-center justify-center bg-white dark:bg-gray-900 ${page >= totalPages ? 'opacity-40' : ''}`}
          >
            <Text className="text-[13px] font-bold text-[#5B4BFF]">Next</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
};
