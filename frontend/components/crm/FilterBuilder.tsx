import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import campaignsService from '@/services/crm/campaigns.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';

type Props = {
  loading?: boolean;
  onApply: (filter: CampaignFilter) => void;
  onCancel?: () => void;
  selectedPreset?: CampaignFilter | null;
  submitLabel?: string;
};

type BoughtChoice = 'last_6m' | 'never' | 'over_1yr' | null;

const PAYMENT_OPTIONS = [
  { id: 'CASH', label: 'Cash', values: ['CASH'] as const },
  { id: 'CARD_EMI', label: 'Card EMI', values: ['CREDIT_CARD', 'EMI'] as const },
  { id: 'UPI', label: 'UPI', values: ['UPI'] as const },
] as const;

const monthsAgoIso = (months: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d.toISOString();
};

export function FilterBuilder({ loading, onApply, onCancel, selectedPreset }: Props) {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [brandOptions, setBrandOptions] = useState<string[]>([]);
  const [tagOptions, setTagOptions] = useState<string[]>([]);

  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [bought, setBought] = useState<BoughtChoice>(null);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedPayKeys, setSelectedPayKeys] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('');

  const [showAllCities, setShowAllCities] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [matchCount, setMatchCount] = useState<number>(0);
  const [counting, setCounting] = useState(false);

  // Load real cities, brands & tags from backend
  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.allSettled([
      campaignsService.getFilterOptions<any>({ accessToken }),
      salesService.get<any>('/newPhones', { params: { limit: 60, page: 1 } }, { accessToken }),
    ]).then(([optRes, phonesRes]) => {
      if (!active) return;
      if (optRes.status === 'fulfilled') {
        const d = optRes.value.data?.data ?? {};
        if (Array.isArray(d.cities) && d.cities.length > 0) {
          setCityOptions(d.cities);
        }
        if (Array.isArray(d.tags)) {
          setTagOptions(d.tags);
        }
      }
      if (phonesRes.status === 'fulfilled') {
        const phones = C.asList(phonesRes.value.data, ['newPhones', 'phones', 'items']);
        const uniqueBrands = [...new Set(phones.map((p: any) => String(p.brand || '').trim()).filter(Boolean))];
        if (uniqueBrands.length > 0) {
          setBrandOptions(uniqueBrands.slice(0, 8));
        }
      }
    });
    return () => {
      active = false;
    };
  }, [accessToken]);

  // Apply incoming preset if passed
  useEffect(() => {
    return scheduleAfterRender(() => {
      if (!selectedPreset) return;
      if (selectedPreset.cities?.length) setSelectedCities(selectedPreset.cities);
      if (selectedPreset.leadBrands?.length) setSelectedBrands(selectedPreset.leadBrands);
      if (selectedPreset.tags?.length) setSelectedTag(selectedPreset.tags[0]);
      if (selectedPreset.hasPurchased === false) setBought('never');
      else if (selectedPreset.purchasedAfter) setBought('last_6m');
      else if (selectedPreset.purchasedBefore) setBought('over_1yr');
      if (selectedPreset.preferredPaymentMethods?.length) {
        const keys: string[] = [];
        for (const opt of PAYMENT_OPTIONS) {
          if (opt.values.some(v => selectedPreset.preferredPaymentMethods?.includes(v))) {
            keys.push(opt.id);
          }
        }
        setSelectedPayKeys(keys);
      }
    });
  }, [selectedPreset]);

  const filter = useMemo<CampaignFilter>(() => {
    const paymentMethods = selectedPayKeys.flatMap(k => {
      const opt = PAYMENT_OPTIONS.find(o => o.id === k);
      return opt ? [...opt.values] : [];
    }) as CampaignFilter['preferredPaymentMethods'];

    const out: CampaignFilter = {
      audienceType: 'ALL',
      ...(selectedCities.length ? { cities: selectedCities } : {}),
      ...(selectedBrands.length ? { leadBrands: selectedBrands } : {}),
      ...(paymentMethods?.length ? { preferredPaymentMethods: paymentMethods } : {}),
      ...(selectedTag ? { tags: [selectedTag] } : {}),
    };

    if (bought === 'never') {
      out.hasPurchased = false;
    } else if (bought === 'last_6m') {
      out.hasPurchased = true;
      out.purchasedAfter = monthsAgoIso(6);
    } else if (bought === 'over_1yr') {
      out.hasPurchased = true;
      out.purchasedBefore = monthsAgoIso(12);
    }

    return out;
  }, [bought, selectedBrands, selectedCities, selectedPayKeys, selectedTag]);

  // Live preview count whenever selections change
  const refreshCount = useCallback(async () => {
    if (!accessToken) return;
    try {
      setCounting(true);
      const res = await campaignsService.previewFilter<any>(filter, 1, 1, { accessToken });
      const total = Number(
        res.data?.pagination?.total ??
          res.data?.data?.pagination?.total ??
          C.asList(res.data, ['customers', 'items']).length ??
          0,
      );
      setMatchCount(total);
    } catch {
      setMatchCount(0);
    } finally {
      setCounting(false);
    }
  }, [accessToken, filter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshCount();
    }, 180);
    return () => clearTimeout(timer);
  }, [refreshCount]);

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter(item => item !== value) : [...list, value]);
  };

  const resetAll = () => {
    setSelectedCities([]);
    setBought(null);
    setSelectedBrands([]);
    setSelectedPayKeys([]);
    setSelectedTag('');
    setShowAllCities(false);
  };

  const displayedCities = showAllCities ? cityOptions : cityOptions.slice(0, 3);
  const hasMoreCities = !showAllCities && cityOptions.length > 3;

  return (
    <View className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Top Bar */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={onCancel} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>Choose people</Text>
        <Pressable onPress={resetAll} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Reset</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 24, paddingTop: 6 }}
        showsVerticalScrollIndicator={false}
      >
        {/* City */}
        {cityOptions.length > 0 && (
          <>
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>City</Text>
            <View className="mb-4 flex-row flex-wrap">
              {displayedCities.map(city => {
                const active = selectedCities.includes(city);
                return (
                  <Pressable
                    key={city}
                    onPress={() => toggleItem(selectedCities, city, setSelectedCities)}
                    style={active ? undefined : C.soft}
                    className={`mb-2.5 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                      active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                    }`}
                  >
                    <Text className={`text-[14px] font-bold ${active ? 'text-white' : C.ink}`}>{city}</Text>
                  </Pressable>
                );
              })}
              {hasMoreCities && (
                <Pressable
                  onPress={() => setShowAllCities(true)}
                  style={C.soft}
                  className="mb-2.5 mr-2 h-10 items-center justify-center rounded-full bg-white px-4 dark:bg-gray-900"
                >
                  <Text className={`text-[14px] font-bold ${C.ink}`}>+ More</Text>
                </Pressable>
              )}
            </View>
          </>
        )}

        {/* Bought */}
        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Bought</Text>
        <View className="mb-4 flex-row justify-between">
          {(
            [
              { id: 'never', label: 'Never' },
              { id: 'last_6m', label: 'Last 6 m' },
              { id: 'over_1yr', label: 'Over 1 yr' },
            ] as const
          ).map(item => {
            const active = bought === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setBought(prev => (prev === item.id ? null : item.id))}
                style={active ? undefined : C.soft}
                className={`h-14 w-[31.5%] items-center justify-center rounded-[18px] bg-white dark:bg-gray-900 ${
                  active ? 'border-2 border-[#5B4BFF]' : ''
                }`}
              >
                <Text className={`text-[14px] font-extrabold ${C.ink}`}>{item.label}</Text>
                {active && (
                  <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                    <Feather name="check" size={11} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Likes brand */}
        {brandOptions.length > 0 && (
          <>
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Likes brand</Text>
            <View className="mb-4 flex-row flex-wrap">
              {brandOptions.map(brand => {
                const active = selectedBrands.includes(brand);
                return (
                  <Pressable
                    key={brand}
                    onPress={() => toggleItem(selectedBrands, brand, setSelectedBrands)}
                    style={active ? undefined : C.soft}
                    className={`mb-2.5 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                      active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                    }`}
                  >
                    <Text className={`text-[14px] font-bold ${active ? 'text-white' : C.ink}`}>{brand}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Pays by */}
        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Pays by</Text>
        <View className="mb-4 flex-row flex-wrap">
          {PAYMENT_OPTIONS.map(opt => {
            const active = selectedPayKeys.includes(opt.id);
            return (
              <Pressable
                key={opt.id}
                onPress={() => toggleItem(selectedPayKeys, opt.id, setSelectedPayKeys)}
                style={active ? undefined : C.soft}
                className={`mb-2.5 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[14px] font-bold ${active ? 'text-white' : C.ink}`}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tag */}
        {tagOptions.length > 0 && (
          <>
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Tag</Text>
            <Pressable
              onPress={() => setTagPickerOpen(true)}
              style={C.soft}
              className="h-14 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-semibold ${selectedTag ? C.ink : 'text-[#9A96AE]'}`}>
                {selectedTag || 'All tags'}
              </Text>
              <Feather name="chevron-down" size={18} color="#5B4BFF" />
            </Pressable>
          </>
        )}
      </ScrollView>

      {/* Bottom Match Count & Apply Pill */}
      <View className="px-5 pb-6 pt-2">
        <View className="mb-3 flex-row items-baseline justify-center">
          {counting ? (
            <ActivityIndicator size="small" color="#5B4BFF" />
          ) : (
            <Text className={`text-[15px] ${C.muted}`}>
              <Text className={`text-[17px] font-extrabold ${C.ink}`}>{matchCount}</Text> people match
            </Text>
          )}
        </View>
        <Pressable
          disabled={loading}
          onPress={() => onApply(filter)}
          className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
        >
          <Text className="text-[16px] font-extrabold text-white">
            {loading ? 'Applying…' : `Use these ${matchCount} people`}
          </Text>
        </Pressable>
      </View>

      {/* Tag Picker Modal */}
      <Modal visible={tagPickerOpen} transparent animationType="slide" onRequestClose={() => setTagPickerOpen(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <View className="max-h-[60%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Choose tag</Text>
              <Pressable onPress={() => setTagPickerOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  setSelectedTag('');
                  setTagPickerOpen(false);
                }}
                className={`mb-2 rounded-2xl px-4 py-3.5 ${
                  selectedTag === '' ? 'bg-[#EEECFF] dark:bg-violet-950/50' : 'bg-[#F6F5FA] dark:bg-gray-800'
                }`}
              >
                <Text className={`text-[15px] font-bold ${C.ink}`}>All tags</Text>
              </Pressable>
              {tagOptions.length === 0 ? (
                <Text className={`py-4 text-center text-[13px] ${C.muted}`}>No customer tags created yet.</Text>
              ) : (
                tagOptions.map(tag => (
                  <Pressable
                    key={tag}
                    onPress={() => {
                      setSelectedTag(tag);
                      setTagPickerOpen(false);
                    }}
                    className={`mb-2 flex-row items-center justify-between rounded-2xl px-4 py-3.5 ${
                      selectedTag === tag ? 'bg-[#EEECFF] dark:bg-violet-950/50' : 'bg-[#F6F5FA] dark:bg-gray-800'
                    }`}
                  >
                    <Text className={`text-[15px] font-bold ${C.ink}`}>{tag}</Text>
                    {selectedTag === tag && <Feather name="check" size={18} color="#5B4BFF" />}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
