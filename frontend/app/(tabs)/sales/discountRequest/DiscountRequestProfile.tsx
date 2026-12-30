import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import * as D from '@/components/discountRequest/discountKit';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import discountRequestService from '@/services/discountRequest.service';
import { DiscountRequestDetails, DiscountStatus } from '@/types/discountRequest.types';
import { useDiscountRequestRouteBase } from '@/components/discountRequest/useDiscountRequestRouteBase';

export default function DiscountRequestProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken, role } = useAuth();
  const { baseHref } = useDiscountRequestRouteBase();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const requestId = Array.isArray(id) ? id[0] : id;

  const [discountRequest, setDiscountRequest] = useState<DiscountRequestDetails | null>(null);
  const [inventoryItem, setInventoryItem] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [differentPrice, setDifferentPrice] = useState('');
  const [adminComment, setAdminComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchData = useCallback(async () => {
    if (!accessToken || !requestId) return;
    setErrorMessage(null);
    try {
      const drRes = await discountRequestService.getById<any>(requestId, undefined, { accessToken });
      const dr = (drRes.data?.discountRequest ?? drRes.data?.data) as DiscountRequestDetails | undefined;
      if (!dr) {
        router.back();
        return;
      }
      setDiscountRequest(dr);

      const endpointMap: Record<string, { endpoint: string; key: string }> = {
        NEW_PHONE: { endpoint: `/newPhones/${dr.inventoryId}`, key: 'newPhone' },
        OLD_PHONE: { endpoint: `/oldPhones/${dr.inventoryId}`, key: 'oldPhone' },
        OTHER_INVENTORY: { endpoint: `/otherInventory/${dr.inventoryId}`, key: 'otherInventory' },
      };
      const target = endpointMap[dr.inventoryType];
      if (target) {
        try {
          const invRes = await discountRequestService.get<any>(target.endpoint, undefined, { accessToken });
          setInventoryItem(invRes.data?.[target.key] ?? invRes.data ?? null);
        } catch {
          setInventoryItem(null);
        }
      }
    } catch (error: any) {
      setErrorMessage(mapApiError(error, { action: 'Load discount request' }).message);
      notifyError(error, { fallbackMessage: 'Failed to load discount request details', title: 'Error' });
      if (error?.response?.status === 401) {
        router.push('/auth/login');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken, requestId, router]);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchData();
  }, [fetchData]);

  const phoneTitle = useMemo(() => {
    const model = inventoryItem?.model || inventoryItem?.name || '';
    const brand = inventoryItem?.brand || '';
    const combined = [brand, model].filter(Boolean).join(' ').trim();
    return combined || `Item #${discountRequest?.inventoryId ?? ''}`;
  }, [discountRequest?.inventoryId, inventoryItem]);

  const variantLabel = useMemo(() => {
    const pv = discountRequest?.phoneVariant;
    const ram = pv?.ram ?? inventoryItem?.ram;
    const storage = pv?.storage ?? inventoryItem?.storage;
    const color = pv?.color ?? inventoryItem?.color;
    const mem = [ram, storage]
      .filter(Boolean)
      .map(v => String(v).replace(/\s*GB$/i, ''))
      .join('/');
    return [mem, color].filter(Boolean).join(' ');
  }, [discountRequest?.phoneVariant, inventoryItem]);

  const handleReview = async (status: DiscountStatus) => {
    if (!discountRequest) return;
    if (status === DiscountStatus.MODIFIED) {
      const parsed = Number(differentPrice.replace(/[^\d]/g, ''));
      if (!(parsed > 0) || parsed >= discountRequest.originalPrice) {
        notifyError('Enter a valid price lower than list price.', { title: 'Invalid Price' });
        return;
      }
    }

    try {
      setSubmittingReview(true);
      await discountRequestService.review(
        discountRequest.id,
        {
          adminComment: adminComment.trim() || undefined,
          ...(status === DiscountStatus.MODIFIED
            ? { modifiedPrice: Number(differentPrice.replace(/[^\d]/g, '')) }
            : {}),
          status,
        },
        { accessToken },
      );
      notifySuccess(
        status === DiscountStatus.APPROVED
          ? 'Discount approved'
          : status === DiscountStatus.REJECTED
            ? 'Discount rejected'
            : 'Counter price sent',
      );
      void fetchData();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to submit review.', title: 'Error' });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading && !discountRequest) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <DetailSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!discountRequest) {
    return (
      <SafeAreaView className="flex-1 justify-center bg-[#F3F2F8] px-5 dark:bg-gray-950">
        <EmptyStateCard
          actionLabel={errorMessage ? 'Retry' : 'Go back'}
          description={errorMessage || 'Discount request could not be found.'}
          icon={errorMessage ? 'alert-circle' : 'tag'}
          iconBgClassName={errorMessage ? 'bg-[#FDECEC] dark:bg-red-950/50' : undefined}
          iconColor={errorMessage ? '#D93025' : undefined}
          onAction={() => {
            if (errorMessage) void fetchData();
            else router.back();
          }}
          title={errorMessage ? 'Could not load request' : 'Request not found'}
        />
      </SafeAreaView>
    );
  }

  const isManager = role === 'ADMIN' || role === 'STORE_MANAGER';
  const isPending = discountRequest.status === DiscountStatus.PENDING;
  const savings = D.formatDiscountPercent(discountRequest.originalPrice, discountRequest.requestedPrice);

  // =========================================================================
  // VIEW A: Manager / Admin "Approve discount" screen (Mockup #4)
  // =========================================================================
  if (isManager && isPending) {
    const costBasis = Number(inventoryItem?.finalPurchasePrice ?? inventoryItem?.basePrice ?? 0);
    const marginAfter =
      costBasis > 0 && costBasis < discountRequest.requestedPrice ? discountRequest.requestedPrice - costBasis : null;

    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          {/* Header */}
          <View className="flex-row items-center justify-between px-4 py-3">
            <D.DiscountBackButton isDark={isDark} onPress={() => router.back()} />
            <Text className={`text-[18px] font-extrabold ${D.ink}`}>Approve discount</Text>
            <View className="w-11" />
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16, paddingTop: 4 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Requester Hero Card */}
            <View style={D.soft} className="rounded-[24px] bg-white p-5 dark:bg-gray-900">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 flex-row items-center pr-2">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
                    <Text className="text-[16px] font-extrabold text-[#5B4BFF]">
                      {D.initials(discountRequest.employee?.name)}
                    </Text>
                  </View>
                  <View className="ml-3 min-w-0 flex-1">
                    <Text className={`text-[22px] font-extrabold leading-[26px] ${D.ink}`}>
                      {discountRequest.employee?.name || 'Staff'} asks
                    </Text>
                    <Text numberOfLines={1} className={`mt-1 text-[13px] ${D.muted}`}>
                      For {discountRequest.customerName || 'Customer'} · {D.formatTimeAgo(discountRequest.createdAt)}
                    </Text>
                  </View>
                </View>
                <View className="rounded-full bg-[#ECE9FF] px-3 py-1 dark:bg-violet-950/60">
                  <Text className="text-[12px] font-bold text-[#5B4BFF]">New</Text>
                </View>
              </View>

              <View className="mt-4 flex-row gap-3">
                <View className="flex-1 rounded-[18px] bg-[#F7F6FC] p-3.5 dark:bg-gray-800">
                  <Text className={`text-[12px] font-semibold ${D.muted}`}>List price</Text>
                  <Text className={`mt-1 text-[20px] font-extrabold ${D.ink}`}>
                    {D.rupees(discountRequest.originalPrice)}
                  </Text>
                </View>
                <View className="flex-1 rounded-[18px] bg-[#ECE9FF] p-3.5 dark:bg-violet-950/60">
                  <Text className="text-[12px] font-semibold text-[#5B4BFF]">Asked</Text>
                  <Text className={`mt-1 text-[20px] font-extrabold ${D.ink}`}>
                    {D.rupees(discountRequest.requestedPrice)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Phone & Margin Card */}
            <View style={D.soft} className="mt-4 overflow-hidden rounded-[24px] bg-white px-4 dark:bg-gray-900">
              {[
                ['Phone', [phoneTitle, variantLabel].filter(Boolean).join(' · ')],
                ['Discount', `${D.rupees(savings.off)} · ${savings.pct}%`],
                ['Our margin after', marginAfter !== null ? D.rupees(marginAfter) : '—'],
                ['Reason', discountRequest.customerName ? `For ${discountRequest.customerName}` : 'Customer request'],
              ].map(([label, val], idx) => (
                <View key={label} className={`flex-row items-center justify-between py-3.5 ${idx > 0 ? D.line : ''}`}>
                  <Text className={`text-[14px] ${D.muted}`}>{label}</Text>
                  <Text numberOfLines={1} className={`ml-4 flex-1 text-right text-[14px] font-bold ${D.ink}`}>
                    {val}
                  </Text>
                </View>
              ))}
            </View>

            {/* Different price input */}
            <Text className={`mb-1.5 mt-4 text-[13px] font-semibold ${D.muted}`}>Or give a different price (₹)</Text>
            <View
              style={D.soft}
              className="h-[54px] justify-center overflow-hidden rounded-[18px] bg-white px-4 dark:bg-gray-900"
            >
              <TextInput
                value={differentPrice}
                onChangeText={val => setDifferentPrice(val.replace(/[^\d]/g, ''))}
                placeholder={String(Math.round(discountRequest.requestedPrice))}
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                style={{ minWidth: 0 }}
                className={`min-w-0 flex-1 text-center text-[16px] font-semibold ${D.ink}`}
              />
            </View>

            {/* Comment input */}
            <Text className={`mb-1.5 mt-4 text-[13px] font-semibold ${D.muted}`}>Comment (optional)</Text>
            <View
              style={D.soft}
              className="h-[54px] justify-center overflow-hidden rounded-[18px] bg-white px-4 dark:bg-gray-900"
            >
              <TextInput
                value={adminComment}
                onChangeText={setAdminComment}
                placeholder="Ok, give free cover"
                placeholderTextColor="#9CA3AF"
                style={{ minWidth: 0 }}
                className={`min-w-0 flex-1 text-center text-[15px] ${D.ink}`}
              />
            </View>
          </ScrollView>

          {/* Bottom Review Action Bar */}
          <View className="px-4 pb-4 pt-2">
            <View className="mb-2.5 flex-row gap-3">
              <Pressable
                disabled={submittingReview}
                onPress={() => void handleReview(DiscountStatus.REJECTED)}
                style={D.soft}
                className="h-[50px] flex-1 flex-row items-center justify-center rounded-full bg-[#FDECEC]"
              >
                <Feather name="x" size={17} color="#D93025" />
                <Text className="ml-1.5 text-[15px] font-bold text-[#D93025]">Reject</Text>
              </Pressable>
              <Pressable
                disabled={submittingReview}
                onPress={() => void handleReview(DiscountStatus.MODIFIED)}
                style={D.soft}
                className="h-[50px] flex-1 items-center justify-center rounded-full bg-[#ECE9FF]"
              >
                <Text className="text-[15px] font-bold text-[#5B4BFF]">Change</Text>
              </Pressable>
            </View>
            <Pressable
              disabled={submittingReview}
              onPress={() => void handleReview(DiscountStatus.APPROVED)}
              style={D.soft}
              className="h-[54px] flex-row items-center justify-center rounded-full bg-[#15803D]"
            >
              {submittingReview ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#FFFFFF" />
                  <Text className="ml-2 text-[16px] font-bold text-white">
                    Approve {D.rupees(discountRequest.requestedPrice)}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW B: "Discount" Detail + Timeline screen (Mockup #3)
  // =========================================================================
  const badge = D.getDiscountStatusBadge(discountRequest.status, discountRequest.modifiedPrice);
  const heroBadgeLabel = discountRequest.status === DiscountStatus.MODIFIED ? 'Manager changed price' : badge.label;
  const heroPrice =
    discountRequest.status === DiscountStatus.MODIFIED && discountRequest.modifiedPrice
      ? discountRequest.modifiedPrice
      : discountRequest.requestedPrice;

  const timelineSteps = [
    {
      active: true,
      sub: `${discountRequest.employee?.name || 'Staff'} · ${D.formatClockTime(discountRequest.createdAt)}`,
      title: 'Sent to manager',
    },
    {
      active: !isPending,
      sub: isPending ? 'Waiting for review' : D.formatClockTime(discountRequest.updatedAt),
      title: isPending ? 'Manager review' : 'Reviewed by manager',
    },
    {
      active: !isPending,
      sub: discountRequest.adminComment ? `"${discountRequest.adminComment}"` : isPending ? 'Pending' : badge.label,
      title:
        discountRequest.status === DiscountStatus.MODIFIED && discountRequest.modifiedPrice
          ? `New price ${D.rupees(discountRequest.modifiedPrice)}`
          : discountRequest.status === DiscountStatus.APPROVED
            ? `Approved ${D.rupees(discountRequest.requestedPrice)}`
            : discountRequest.status === DiscountStatus.REJECTED
              ? 'Request rejected'
              : 'Decision',
    },
    {
      active: false,
      sub: 'Not yet',
      title: 'Use in bill',
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <D.DiscountBackButton isDark={isDark} onPress={() => router.back()} />
        <Text className={`text-[18px] font-extrabold ${D.ink}`}>Discount</Text>
        <View className="w-11" />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B4BFF" />}
      >
        {/* Hero Price Card */}
        <View style={D.soft} className="items-center rounded-[24px] bg-white px-5 py-6 dark:bg-gray-900">
          <D.DiscountStatusPill label={heroBadgeLabel} tone={badge.tone} />
          <Text className={`mt-3 text-[13px] ${D.muted}`}>
            You asked {D.rupees(discountRequest.requestedPrice)}
            {discountRequest.status === DiscountStatus.MODIFIED ? ' · Manager offers' : ''}
          </Text>
          <Text className={`mt-1 text-[38px] font-extrabold tracking-tight ${D.ink}`}>{D.rupees(heroPrice)}</Text>
          <Text className={`mt-1 text-[13px] ${D.muted}`}>
            {new Date(discountRequest.createdAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>

        {/* Phone & Customer Card */}
        <View style={D.soft} className="mt-4 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
            <Feather name="smartphone" size={20} color={isDark ? '#FFFFFF' : '#15121F'} />
          </View>
          <View className="ml-3 mr-2 min-w-0 flex-1">
            <Text numberOfLines={1} className={`text-[15px] font-bold ${D.ink}`}>
              {[phoneTitle, variantLabel].filter(Boolean).join(' · ')}
            </Text>
            <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${D.muted}`}>
              For {discountRequest.customerName || 'Customer'} · List {D.rupees(discountRequest.originalPrice)}
            </Text>
          </View>
          <Text className={`text-[14px] font-medium ${D.muted}`}>{variantLabel ? 'Variant' : 'None'}</Text>
        </View>

        {/* Timeline Card */}
        <View style={D.soft} className="mt-4 rounded-[24px] bg-white p-5 dark:bg-gray-900">
          {timelineSteps.map((step, idx) => {
            const isLast = idx === timelineSteps.length - 1;
            return (
              <View key={step.title} className="flex-row">
                <View className="items-center">
                  <View className={`h-3.5 w-3.5 rounded-full ${step.active ? 'bg-[#5B4BFF]' : 'bg-[#D1D5DB]'}`} />
                  {!isLast && (
                    <View className={`my-1 w-0.5 flex-1 ${step.active ? 'bg-[#5B4BFF]/40' : 'bg-[#E5E7EB]'}`} />
                  )}
                </View>
                <View className={`ml-3.5 flex-1 ${!isLast ? 'pb-4' : ''}`}>
                  <Text className={`text-[15px] font-bold ${D.ink}`}>{step.title}</Text>
                  <Text className={`mt-0.5 text-[13px] ${D.muted}`}>{step.sub}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom 2-Button Bar */}
      <View className="flex-row gap-3 px-4 pb-4 pt-2">
        <Pressable
          onPress={() =>
            router.push(
              (isPending
                ? `${baseHref}/EditDiscountRequest?id=${discountRequest.id}`
                : `${baseHref}/AddDiscountRequest`) as any,
            )
          }
          style={D.soft}
          className="h-[52px] flex-1 items-center justify-center rounded-full bg-white dark:bg-gray-900"
        >
          <Text className={`text-[15px] font-bold ${D.ink}`}>{isPending ? 'Edit' : 'Ask again'}</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/sales/add' as any)}
          style={D.soft}
          className="h-[52px] flex-1 items-center justify-center rounded-full bg-[#5B4BFF]"
        >
          <Text className="text-[15px] font-bold text-white">Use in bill</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
