import { useColorScheme } from 'nativewind';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Linking, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import type { CustomerDetails } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import * as C from '@/components/customers/customerKit';
import { notifyError, notifySuccess } from '@/lib/toast';
import oldPhoneService from '@/services/oldPhone.service';
import customersService from '@/services/crm/customers.service';
import followUpsService from '@/services/crm/followUps.service';
import activitiesService from '@/services/crm/activities.service';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { CrossPlatformDatePicker } from '@/components/ui/CrossPlatformDatePicker';

type ProfileTab = 'bills' | 'leads' | 'notes';

interface EnrichedSale {
  id: number;
  status?: string;
  createdAt: string;
  quantity?: number;
  totalPrice: number;
  inventoryType?: string;
  paymentMethod?: string;
  inventory?: {
    brand?: string;
    model?: string;
    name?: string;
    newPhone?: { brand?: string; model?: string; name?: string };
  };
}

interface SoldOldPhone {
  id: number;
  brand?: string;
  model?: string;
  createdAt?: string;
  purchaseStatus?: string;
  purchasedAt?: string | null;
  finalPurchasePrice?: number | string | null;
}

interface ActivityNote {
  id: number;
  createdAt: string;
  activityType?: string;
  description?: string | null;
}

interface IdentityWithImages {
  aadharNumber?: string | null;
  panCardImage?: string | null;
  aadharImage?: string[] | null;
  panCardNumber?: string | null;
}

const getSaleTitle = (sale: EnrichedSale) => {
  const model = sale.inventory?.newPhone ?? sale.inventory;
  const label = [model?.model ?? model?.name].filter(Boolean).join(' ').trim();
  if (label) return label;
  if (sale.inventoryType === 'OLD_PHONE') return 'Old phone';
  if (sale.inventoryType === 'NEW_PHONE' || sale.inventoryType === 'PHONE_VARIANT') return 'New phone';
  return `Bill #${sale.id}`;
};

const getLeadTone = (status?: string | null): C.CustomerBadgeTone => {
  const normalized = String(status || '').toUpperCase();
  if (normalized === 'WON') return 'green';
  if (normalized === 'LOST') return 'neutral';
  if (['HOT', 'INTERESTED', 'NEGOTIATION', 'NEW', 'PROPOSAL'].includes(normalized)) return 'red';
  return 'amber';
};

const formatLeadStatus = (status?: string | null) => {
  const raw = String(status || '')
    .replaceAll('_', ' ')
    .trim();
  if (!raw) return 'Open';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
};

export function CustomerProfileScreen({ routeBase }: { routeBase: string }) {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const customerId = Array.isArray(id) ? id[0] : id;

  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [sales, setSales] = useState<EnrichedSale[]>([]);
  const [oldPhones, setOldPhones] = useState<SoldOldPhone[]>([]);
  const [notes, setNotes] = useState<ActivityNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>('bills');

  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [followUpModal, setFollowUpModal] = useState(false);
  const [followUpDate, setFollowUpDate] = useState<Date>(() => {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    next.setHours(11, 0, 0, 0);
    return next;
  });
  const [followUpNote, setFollowUpNote] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const loadAll = useCallback(async () => {
    if (!accessToken || !customerId) return;
    setErrorMessage(null);
    try {
      const [custRes, oldPhonesRes, activitiesRes] = await Promise.allSettled([
        customersService.getById<any>(customerId, { accessToken }),
        oldPhoneService.list<any>({ limit: 100 }, { accessToken }),
        activitiesService.byCustomer<any>(customerId, { limit: 50 }, { accessToken }),
      ]);

      if (custRes.status === 'fulfilled') {
        const data = (custRes.value?.data?.data ?? custRes.value?.data?.customer ?? null) as CustomerDetails | null;
        setCustomer(data);

        const baseSales = Array.isArray(data?.sales) ? data.sales : [];
        if (baseSales.length > 0) {
          const detailResults = await Promise.allSettled(
            baseSales.map(s => salesService.get<any>(`/sales/${s.id}`, {}, { accessToken })),
          );
          const enriched: EnrichedSale[] = [];
          baseSales.forEach((baseSale, idx) => {
            const detail = detailResults[idx];
            if (detail.status === 'fulfilled') {
              const full = detail.value?.data?.sale ?? detail.value?.data?.data ?? baseSale;
              if (String(full?.status || '').toUpperCase() !== 'CANCELLED') {
                enriched.push(full);
              }
            } else {
              enriched.push(baseSale);
            }
          });
          setSales(enriched.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
        } else {
          setSales([]);
        }
      } else {
        const err = custRes.reason as any;
        setErrorMessage(mapApiError(err, { action: 'Load customer' }).message);
        notifyError(err, { fallbackMessage: 'Failed to load customer details', title: 'Error' });
        if (err?.response?.status === 401) {
          router.push('/auth/login');
        }
        return;
      }

      if (oldPhonesRes.status === 'fulfilled') {
        const rawPhones = (oldPhonesRes.value?.data?.oldPhones ?? oldPhonesRes.value?.data?.data ?? []) as any[];
        setOldPhones(
          rawPhones.filter(
            p =>
              Number(p?.customerId ?? p?.customer?.id) === Number(customerId) &&
              String(p?.purchaseStatus || '').toUpperCase() !== 'REJECTED',
          ),
        );
      }

      if (activitiesRes.status === 'fulfilled') {
        const actList = (activitiesRes.value?.data?.data ??
          activitiesRes.value?.data?.activities ??
          []) as ActivityNote[];
        setNotes(actList);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken, customerId, router]);

  useFocusEffect(
    useCallback(() => {
      void loadAll();
    }, [loadAll]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadAll();
  }, [loadAll]);

  const stats = useMemo(() => {
    const activeSales = sales.filter(s => String(s.status || '').toUpperCase() !== 'CANCELLED');
    const boughtCount = activeSales.length;
    const totalSpent = activeSales.reduce((acc, s) => acc + Number(s.totalPrice || 0), 0);

    const candidateDates = [
      ...activeSales.map(s => s.createdAt),
      ...oldPhones.map(p => p.purchasedAt || p.createdAt || ''),
      customer?.activities?.[0]?.createdAt || '',
      customer?.lastInteraction || '',
    ]
      .filter(Boolean)
      .sort()
      .reverse();

    return {
      boughtCount,
      lastDate: candidateDates[0] || null,
      totalSpent,
    };
  }, [customer, oldPhones, sales]);

  const metaLine = useMemo(() => {
    if (!customer) return '';
    return [C.mask(customer.phoneNumber), customer.city, C.formatSinceYear(customer.createdAt)]
      .filter(Boolean)
      .join(' · ');
  }, [customer]);

  const handleCall = () => {
    const phone = (customer?.phoneNumber || '').replace(/\D/g, '');
    if (!phone) return;
    void Linking.openURL(`tel:${phone}`);
  };

  const handleWhatsApp = () => {
    const phone = (customer?.phoneNumber || '').replace(/\D/g, '').slice(-10);
    if (!phone) return;
    void Linking.openURL(`https://wa.me/91${phone}`);
  };

  const handleSaveNote = async () => {
    const trimmed = noteInput.trim();
    if (!trimmed || !accessToken || !customerId) return;
    try {
      setSavingNote(true);
      await activitiesService.post(
        '/activities',
        {
          activityType: 'NOTE',
          customerId: Number(customerId),
          description: trimmed,
        },
        undefined,
        { accessToken },
      );
      setNoteInput('');
      notifySuccess('Note saved');
      void loadAll();
    } catch (error) {
      notifyError(error, { title: 'Could not save note' });
    } finally {
      setSavingNote(false);
    }
  };

  const handleScheduleFollowUp = async () => {
    if (!accessToken || !customerId) return;
    try {
      setSavingFollowUp(true);
      await followUpsService.create(
        {
          customerId: Number(customerId),
          followUpDate: followUpDate.toISOString(),
          note: followUpNote.trim() || undefined,
          type: 'CALL',
        },
        { accessToken },
      );
      setFollowUpNote('');
      setFollowUpModal(false);
      notifySuccess('Follow-up scheduled');
      void loadAll();
    } catch (error) {
      notifyError(error, { title: 'Could not schedule follow-up' });
    } finally {
      setSavingFollowUp(false);
    }
  };

  if (loading && !customer) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <DetailSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950 justify-center px-5">
        <EmptyStateCard
          actionLabel={errorMessage ? 'Retry' : 'Go back'}
          description={errorMessage || 'Customer profile could not be found.'}
          icon={errorMessage ? 'alert-circle' : 'user'}
          iconBgClassName={errorMessage ? 'bg-[#FDECEC] dark:bg-red-950/50' : undefined}
          iconColor={errorMessage ? '#D93025' : undefined}
          onAction={() => {
            if (errorMessage) void loadAll();
            else router.back();
          }}
          title={errorMessage ? 'Could not load customer' : 'Customer not found'}
        />
      </SafeAreaView>
    );
  }

  const identity = customer.identity as (CustomerDetails['identity'] & IdentityWithImages) | null;
  const fullAddress = [customer.address, customer.city, customer.district, customer.state, customer.pinCode]
    .filter(Boolean)
    .join(', ');

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B4BFF" />}
      >
        {/* Top bar */}
        <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
          <C.CustomerCircleButton icon="chevron-left" isDark={isDark} label="Back" onPress={() => router.back()} />
          <Pressable
            accessibilityLabel="Edit customer"
            accessibilityRole="button"
            onPress={() => router.push(`${routeBase}/EditCustomer?id=${customer.id}` as any)}
            style={C.soft}
            className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
          >
            <MaterialCommunityIcons name="pencil-outline" size={20} color="#5B4BFF" />
          </Pressable>
        </View>

        {/* Centered Hero */}
        <View className="items-center px-6 pt-2">
          <C.CustomerAvatar name={customer.name} size="lg" />
          <Text className={`mt-3.5 text-center text-[26px] font-extrabold tracking-tight ${C.ink}`}>
            {customer.name || 'Unnamed customer'}
          </Text>
          {!!metaLine && <Text className={`mt-1 text-center text-[13px] font-medium ${C.muted}`}>{metaLine}</Text>}
        </View>

        {/* 4 Action Buttons */}
        <View className="mt-6 flex-row justify-between px-6">
          {[
            { icon: 'phone' as const, label: 'Call', onPress: handleCall },
            { icon: 'message-circle' as const, label: 'WhatsApp', onPress: handleWhatsApp },
            {
              icon: 'plus' as const,
              label: 'New bill',
              onPress: () => router.push('/(tabs)/sales/add' as any),
            },
            { icon: 'clock' as const, label: 'Follow-up', onPress: () => setFollowUpModal(true) },
          ].map(action => (
            <Pressable
              key={action.label}
              accessibilityLabel={action.label}
              accessibilityRole="button"
              onPress={action.onPress}
              className="items-center"
            >
              <View
                style={C.soft}
                className="h-[54px] w-[54px] items-center justify-center rounded-full bg-white dark:bg-gray-900"
              >
                <Feather name={action.icon} size={20} color="#5B4BFF" />
              </View>
              <Text className={`mt-2 text-[12px] font-bold ${C.ink}`}>{action.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* 3 Stat Cards */}
        <View className="mt-6 flex-row gap-3 px-4">
          <View style={C.soft} className="flex-1 rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <Text className={`text-[13px] font-semibold ${C.muted}`}>Bought</Text>
            <Text className={`mt-1 text-[22px] font-extrabold ${C.ink}`}>{stats.boughtCount}</Text>
          </View>
          <View style={C.soft} className="flex-1 rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <Text className={`text-[13px] font-semibold ${C.muted}`}>Spent</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit className={`mt-1 text-[22px] font-extrabold ${C.ink}`}>
              {C.shortRupees(stats.totalSpent)}
            </Text>
          </View>
          <View style={C.soft} className="flex-1 rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <Text className={`text-[13px] font-semibold ${C.muted}`}>Last</Text>
            <Text className={`mt-1 text-[20px] font-extrabold leading-[24px] ${C.ink}`}>
              {C.relativeAgo(stats.lastDate)}
            </Text>
          </View>
        </View>

        {/* Segmented Tabs */}
        <View className="mt-5 flex-row gap-2.5 px-4">
          <C.CustomerFilterChip
            active={activeTab === 'bills'}
            equal
            label="Bills"
            onPress={() => setActiveTab('bills')}
          />
          <C.CustomerFilterChip
            active={activeTab === 'leads'}
            equal
            label="Leads"
            onPress={() => setActiveTab('leads')}
          />
          <C.CustomerFilterChip
            active={activeTab === 'notes'}
            equal
            label="Notes"
            onPress={() => setActiveTab('notes')}
          />
        </View>

        {/* Tab Content */}
        {activeTab === 'bills' && (
          <View style={C.soft} className="mx-4 mt-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {sales.length === 0 && oldPhones.length === 0 ? (
              <View className="items-center px-6 py-10">
                <Feather name="file-text" size={22} color={isDark ? '#6B7280' : '#B8B5C6'} />
                <Text className={`mt-2 text-[14px] font-semibold ${C.ink}`}>No bills yet</Text>
                <Text className={`mt-0.5 text-[12px] ${C.muted}`}>Purchases and old phone exchanges appear here.</Text>
              </View>
            ) : (
              <>
                {sales.map((sale, idx) => (
                  <Pressable
                    key={`sale-${sale.id}`}
                    onPress={() => router.push(`/(tabs)/sales/SaleProfile?id=${sale.id}` as any)}
                    className={`flex-row items-center px-4 py-3.5 active:bg-[#F7F6FC] dark:active:bg-gray-800 ${
                      idx > 0 ? C.line : ''
                    }`}
                  >
                    <View className="h-11 w-11 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
                      <Feather name="file-text" size={18} color="#5B4BFF" />
                    </View>
                    <View className="ml-3 mr-2 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${C.ink}`}>
                        {getSaleTitle(sale)}
                      </Text>
                      <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${C.muted}`}>
                        {C.formatBillCode(sale.id, sale.createdAt)} · {C.formatShortDate(sale.createdAt)}
                      </Text>
                    </View>
                    <Text className={`text-[15px] font-extrabold ${C.ink}`}>{C.rupees(sale.totalPrice)}</Text>
                    <Feather
                      name="chevron-right"
                      size={18}
                      color={isDark ? '#6B7280' : '#B8B5C6'}
                      style={{ marginLeft: 8 }}
                    />
                  </Pressable>
                ))}
                {oldPhones.map((phone, idx) => (
                  <Pressable
                    key={`old-${phone.id}`}
                    onPress={() => router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${phone.id}` as any)}
                    className={`flex-row items-center px-4 py-3.5 active:bg-[#F7F6FC] dark:active:bg-gray-800 ${
                      sales.length > 0 || idx > 0 ? C.line : ''
                    }`}
                  >
                    <View className="h-11 w-11 items-center justify-center rounded-full bg-[#FDF3E3] dark:bg-amber-950/60">
                      <Ionicons name="swap-horizontal" size={18} color="#D97706" />
                    </View>
                    <View className="ml-3 mr-2 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${C.ink}`}>
                        Sold old phone
                      </Text>
                      <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${C.muted}`}>
                        {[phone.brand, phone.model].filter(Boolean).join(' ') || 'Device'} ·{' '}
                        {C.formatMonthYear(phone.purchasedAt || phone.createdAt)}
                      </Text>
                    </View>
                    <Text className={`text-[15px] font-extrabold ${C.ink}`}>
                      {C.rupees(Number(phone.finalPurchasePrice || 0))}
                    </Text>
                    <Feather
                      name="chevron-right"
                      size={18}
                      color={isDark ? '#6B7280' : '#B8B5C6'}
                      style={{ marginLeft: 8 }}
                    />
                  </Pressable>
                ))}
              </>
            )}
          </View>
        )}

        {activeTab === 'leads' && (
          <View style={C.soft} className="mx-4 mt-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {customer.leads.length === 0 ? (
              <View className="items-center px-6 py-10">
                <Feather name="target" size={22} color={isDark ? '#6B7280' : '#B8B5C6'} />
                <Text className={`mt-2 text-[14px] font-semibold ${C.ink}`}>No leads yet</Text>
                <Text className={`mt-0.5 text-[12px] ${C.muted}`}>Open and past enquiries will appear here.</Text>
              </View>
            ) : (
              customer.leads.map((lead, idx) => (
                <Pressable
                  key={lead.id}
                  onPress={() => router.push(`/(tabs)/crm/leads/LeadProfile?id=${lead.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 active:bg-[#F7F6FC] dark:active:bg-gray-800 ${
                    idx > 0 ? C.line : ''
                  }`}
                >
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
                    <Feather name="trending-up" size={18} color="#5B4BFF" />
                  </View>
                  <View className="ml-3 mr-2 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${C.ink}`}>
                      {[lead.brand, lead.model].filter(Boolean).join(' ') || `Lead #${lead.id}`}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${C.muted}`}>
                      {lead.nextFollowUp
                        ? `Follow-up ${C.formatShortDate(lead.nextFollowUp)}`
                        : C.formatShortDate(lead.createdAt, true)}
                    </Text>
                  </View>
                  <C.CustomerStatusBadge
                    label={formatLeadStatus(lead.pipelineStage || lead.status)}
                    tone={getLeadTone(lead.pipelineStage || lead.status)}
                  />
                  <Feather
                    name="chevron-right"
                    size={18}
                    color={isDark ? '#6B7280' : '#B8B5C6'}
                    style={{ marginLeft: 8 }}
                  />
                </Pressable>
              ))
            )}
          </View>
        )}

        {activeTab === 'notes' && (
          <View className="mx-4 mt-4 gap-4">
            {/* Add note composer */}
            <View style={C.soft} className="rounded-[24px] bg-white p-4 dark:bg-gray-900">
              <TextInput
                value={noteInput}
                onChangeText={setNoteInput}
                placeholder="Write a quick note about this customer..."
                placeholderTextColor={isDark ? '#9CA3AF' : '#6B6780'}
                multiline
                className={`min-h-[64px] text-[14px] ${C.ink}`}
              />
              <View className="mt-2 flex-row justify-end">
                <Pressable
                  disabled={!noteInput.trim() || savingNote}
                  onPress={() => void handleSaveNote()}
                  className={`h-9 items-center justify-center rounded-full px-4 ${
                    !noteInput.trim() || savingNote ? 'bg-[#ECE9FF] dark:bg-gray-800' : 'bg-[#5B4BFF]'
                  }`}
                >
                  <Text
                    className={`text-[13px] font-bold ${
                      !noteInput.trim() || savingNote ? 'text-[#5B4BFF] dark:text-gray-400' : 'text-white'
                    }`}
                  >
                    {savingNote ? 'Saving...' : 'Add note'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Activity / Notes list */}
            <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
              {notes.length === 0 ? (
                <View className="items-center px-6 py-8">
                  <Feather name="message-square" size={20} color={isDark ? '#6B7280' : '#B8B5C6'} />
                  <Text className={`mt-2 text-[14px] font-semibold ${C.ink}`}>No notes yet</Text>
                </View>
              ) : (
                notes.map((note, idx) => (
                  <View key={note.id} className={`px-4 py-3.5 ${idx > 0 ? C.line : ''}`}>
                    <Text className={`text-[14px] font-medium ${C.ink}`}>
                      {note.description || String(note.activityType || 'Activity').replaceAll('_', ' ')}
                    </Text>
                    <Text className={`mt-1 text-[12px] ${C.muted}`}>{C.formatShortDate(note.createdAt, true)}</Text>
                  </View>
                ))
              )}
            </View>

            {/* Customer Details (email, address, payment, identity) */}
            {(customer.email || fullAddress || customer.preferredPaymentMethod || identity) && (
              <View style={C.soft} className="rounded-[24px] bg-white p-4 dark:bg-gray-900">
                <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Details</Text>
                {!!customer.email && <Text className={`mb-1.5 text-[14px] ${C.ink}`}>Email: {customer.email}</Text>}
                {!!fullAddress && <Text className={`mb-1.5 text-[14px] ${C.ink}`}>Address: {fullAddress}</Text>}
                {!!customer.preferredPaymentMethod && (
                  <Text className={`mb-1.5 text-[14px] ${C.ink}`}>
                    Preferred payment: {customer.preferredPaymentMethod.replaceAll('_', ' ')}
                    {customer.preferredPaymentBank ? ` (${customer.preferredPaymentBank})` : ''}
                  </Text>
                )}
                {!!identity?.aadharNumber && (
                  <Text className={`mb-1.5 text-[14px] ${C.ink}`}>Aadhar: {identity.aadharNumber}</Text>
                )}
                {!!identity?.panCardNumber && (
                  <Text className={`mb-1.5 text-[14px] ${C.ink}`}>PAN: {identity.panCardNumber}</Text>
                )}
                {!!identity?.aadharImage?.length && (
                  <View className="mt-2 flex-row flex-wrap gap-2">
                    {identity.aadharImage.map((uri, i) => (
                      <Image key={`${uri}-${i}`} source={{ uri }} className="h-16 w-16 rounded-xl" />
                    ))}
                  </View>
                )}
                {!!identity?.panCardImage && (
                  <Image source={{ uri: identity.panCardImage }} className="mt-2 h-16 w-16 rounded-xl" />
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Quick Follow-up Modal */}
      <Modal visible={followUpModal} transparent animationType="fade" onRequestClose={() => setFollowUpModal(false)}>
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="flex-1" onPress={() => setFollowUpModal(false)} />
          <View className="rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Schedule follow-up</Text>
              <Pressable onPress={() => setFollowUpModal(false)}>
                <Text className="text-[14px] font-bold text-[#5B4BFF]">Close</Text>
              </Pressable>
            </View>
            <View style={C.soft} className="rounded-[20px] bg-white p-4 dark:bg-gray-900">
              <Text className={`mb-1 text-[13px] font-semibold ${C.muted}`}>Date</Text>
              <CrossPlatformDatePicker
                value={followUpDate}
                onChange={(_e, date) => {
                  if (date) setFollowUpDate(date);
                }}
              />
              <Text className={`mb-1 mt-3 text-[13px] font-semibold ${C.muted}`}>Note (optional)</Text>
              <TextInput
                value={followUpNote}
                onChangeText={setFollowUpNote}
                placeholder="Call regarding upgrade or EMI"
                placeholderTextColor={isDark ? '#9CA3AF' : '#6B6780'}
                className={`rounded-2xl bg-[#F3F2F8] px-3.5 py-2.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              <Pressable
                disabled={savingFollowUp}
                onPress={() => void handleScheduleFollowUp()}
                className="mt-4 h-11 items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                <Text className="text-[14px] font-bold text-white">
                  {savingFollowUp ? 'Scheduling...' : 'Save follow-up'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
