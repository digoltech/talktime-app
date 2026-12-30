import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import usersService from '@/services/users.service';
import { AppImage } from '@/components/ui/AppImage';
import { notifyError, notifyInfo } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

const asList = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(raw[k])) return raw[k];
  }
  if (raw.data && typeof raw.data === 'object') {
    if (Array.isArray(raw.data)) return raw.data;
    for (const k of [...keys, 'items']) {
      if (Array.isArray(raw.data[k])) return raw.data[k];
    }
  }
  return [];
};

const dayIso = (ago: number) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatMonthYear = (iso?: string) => {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not set';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

const roleLabel = (r?: string) => (r === 'ADMIN' ? 'Owner' : r === 'STORE_MANAGER' ? 'Manager' : 'Staff');

export default function UserProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [range, setRange] = useState<'month' | 'today'>('today');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [user, setUser] = useState<any>(null);
  const [sales, setSales] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [oldPhones, setOldPhones] = useState<any[]>([]);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken || !id) {
        setLoading(false);
        return;
      }
      try {
        if (!quiet) setLoading(true);
        setNowMs(Date.now());
        const start = range === 'today' ? dayIso(0) : dayIso(29);
        const end = dayIso(0);

        const [uRes, sRes, lRes, fRes, dRes, oRes] = await Promise.allSettled([
          usersService.getById<any>(id, undefined, { accessToken }),
          salesService.get<any>(
            '/sales',
            { params: { endDate: end, limit: 100, page: 1, startDate: start } },
            { accessToken },
          ),
          salesService.get<any>('/leads', { params: { limit: 100, page: 1 } }, { accessToken }),
          salesService.get<any>('/followUps', { params: { limit: 100, page: 1 } }, { accessToken }),
          salesService.get<any>(
            '/discountRequests',
            { params: { employeeId: id, limit: 100, page: 1 } },
            { accessToken },
          ),
          salesService.get<any>('/oldPhones', { params: { limit: 100, page: 1 } }, { accessToken }),
        ]);

        if (uRes.status === 'fulfilled') {
          setUser(uRes.value.data?.user ?? uRes.value.data?.data ?? uRes.value.data);
        }
        setSales(sRes.status === 'fulfilled' ? asList(sRes.value.data, ['sales', 'items']) : []);
        setLeads(lRes.status === 'fulfilled' ? asList(lRes.value.data, ['leads', 'items']) : []);
        setFollowUps(fRes.status === 'fulfilled' ? asList(fRes.value.data, ['followUps', 'items']) : []);
        setDiscounts(dRes.status === 'fulfilled' ? asList(dRes.value.data, ['discountRequests', 'items']) : []);
        setOldPhones(oRes.status === 'fulfilled' ? asList(oRes.value.data, ['oldPhones', 'items']) : []);
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load staff profile.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, id, range],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const uid = String(id || '');
  const cutoffMs = useMemo(() => {
    const d = new Date(nowMs);
    if (range === 'today') {
      d.setHours(0, 0, 0, 0);
    } else {
      d.setDate(d.getDate() - 30);
    }
    return d.getTime();
  }, [nowMs, range]);

  const userSales = useMemo(
    () => sales.filter(s => String(s.employeeId ?? s.employee?.id ?? '') === uid),
    [sales, uid],
  );
  const totalSalesAmount = useMemo(() => userSales.reduce((acc, s) => acc + Number(s.totalPrice || 0), 0), [userSales]);

  const wonLeads = useMemo(
    () =>
      leads.filter(l => {
        const ownerMatch = String(l.ownerId ?? l.convertedById ?? '') === uid;
        return ownerMatch && String(l.pipelineStage || l.status).toUpperCase() === 'WON';
      }).length,
    [leads, uid],
  );

  const userFollowUps = useMemo(
    () =>
      followUps.filter(
        f =>
          String(f.assignedToId ?? f.createdById ?? '') === uid &&
          new Date(f.followUpDate || f.createdAt).getTime() >= cutoffMs,
      ),
    [cutoffMs, followUps, uid],
  );
  const lateFollowUps = useMemo(
    () =>
      userFollowUps.filter(
        f => String(f.status || '').toUpperCase() === 'PENDING' && new Date(f.followUpDate).getTime() < nowMs,
      ).length,
    [nowMs, userFollowUps],
  );

  const userDiscounts = useMemo(
    () => discounts.filter(d => new Date(d.createdAt).getTime() >= cutoffMs),
    [cutoffMs, discounts],
  );
  const approvedDiscounts = useMemo(
    () => userDiscounts.filter(d => String(d.status || '').toUpperCase() === 'APPROVED').length,
    [userDiscounts],
  );

  const userOldPhones = useMemo(
    () =>
      oldPhones.filter(
        p => String(p.addedById ?? p.boughtById ?? '') === uid && new Date(p.createdAt).getTime() >= cutoffMs,
      ).length,
    [cutoffMs, oldPhones, uid],
  );

  const handleCall = () => {
    const num = String(user?.phoneNumber || '').replace(/\D/g, '');
    if (!num) return notifyInfo('No phone number saved');
    void Linking.openURL(`tel:${num}`);
  };

  const handleWhatsApp = () => {
    const num = String(user?.phoneNumber || '').replace(/\D/g, '');
    if (!num) return notifyInfo('No phone number saved');
    const full = num.length === 10 ? `91${num}` : num;
    void Linking.openURL(`https://wa.me/${full}`);
  };

  const handleGiveTask = () => {
    const route = role === 'ADMIN' ? '/(tabs)/admin-home/Tasks' : '/(tabs)/manager-home/Tasks';
    router.push(route as any);
  };

  const rangeWord = range === 'today' ? 'today' : 'this month';
  const hasPhoto = typeof user?.profilePicture === 'string' && user.profilePicture.startsWith('http');

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 py-3">
        <M.MoreCircleButton
          accessibilityLabel="Back"
          icon="chevron-left"
          isDark={isDark}
          onPress={() => router.back()}
        />
        {role !== 'EMPLOYEE' && id ? (
          <M.MoreCircleButton
            accessibilityLabel="Edit staff"
            icon="edit-2"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push(`/(tabs)/users/EditUserProfile?id=${id}`)}
          />
        ) : (
          <View className="w-11" />
        )}
      </View>

      {loading ? (
        <DetailSkeleton />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 44, paddingTop: 4 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load(true);
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Avatar + Name + Role/Store pills */}
          <View className="mb-5 items-center">
            {hasPhoto ? (
              <AppImage containerClassName="mb-3 h-20 w-20 rounded-full" resizeMode="cover" uri={user.profilePicture} />
            ) : (
              <View className="mb-3 h-20 w-20 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                <Text className="text-[24px] font-extrabold text-[#5B4BFF]">{M.initials(user?.name || 'S')}</Text>
              </View>
            )}
            <Text className={`text-[26px] font-extrabold ${M.ink}`}>{user?.name || 'Staff member'}</Text>
            <View className="mt-2 flex-row items-center">
              <View className="mr-2 rounded-full bg-[#EEECFF] px-3 py-1 dark:bg-violet-950/60">
                <Text className="text-[12px] font-bold text-[#5B4BFF]">{roleLabel(user?.role)}</Text>
              </View>
              <View className="rounded-full bg-[#E9E7F2] px-3 py-1 dark:bg-gray-800">
                <Text className={`text-[12px] font-semibold ${M.muted}`}>
                  {user?.store?.name || (user?.storeId ? `Store #${user.storeId}` : 'Unassigned')}
                </Text>
              </View>
            </View>
          </View>

          {/* 3 Circular Actions */}
          <View className="mb-5 flex-row justify-around px-4">
            {[
              { icon: 'phone' as const, label: 'Call', onPress: handleCall },
              { icon: 'message-circle' as const, label: 'WhatsApp', onPress: handleWhatsApp },
              { icon: 'check-square' as const, label: 'Give task', onPress: handleGiveTask },
            ].map(act => (
              <Pressable key={act.label} onPress={act.onPress} className="items-center">
                <View
                  style={M.soft}
                  className="mb-1.5 h-12 w-12 items-center justify-center rounded-full bg-white dark:bg-gray-900"
                >
                  <Feather name={act.icon} size={20} color="#5B4BFF" />
                </View>
                <Text className={`text-[12px] font-bold ${M.ink}`}>{act.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Today / Month Pill Tabs */}
          <View className="mb-4 flex-row justify-between">
            {(['today', 'month'] as const).map(item => {
              const active = range === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setRange(item)}
                  style={active ? undefined : M.soft}
                  className={`h-11 w-[48.5%] items-center justify-center rounded-full ${
                    active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                  }`}
                >
                  <Text className={`text-[14px] font-bold ${active ? 'text-white' : M.ink}`}>
                    {item === 'today' ? 'Today' : 'Month'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 3 KPI Cards */}
          <View className="mb-5 flex-row justify-between">
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Bills</Text>
              <Text numberOfLines={1} className={`mt-1 text-[20px] font-extrabold ${M.ink}`}>
                {userSales.length}
              </Text>
            </View>
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Sales</Text>
              <Text numberOfLines={1} className={`mt-1 text-[20px] font-extrabold ${M.ink}`}>
                {M.formatLakhs(totalSalesAmount)}
              </Text>
            </View>
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Leads won</Text>
              <Text numberOfLines={1} className={`mt-1 text-[20px] font-extrabold ${M.ink}`}>
                {wonLeads}
              </Text>
            </View>
          </View>

          {/* Activity Card */}
          <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            <View className="flex-row items-center px-4 py-3.5">
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#FDF3E3]">
                <Feather name="phone" size={18} color="#B45309" />
              </View>
              <View className="flex-1">
                <Text className={`text-[15px] font-extrabold ${M.ink}`}>Follow-ups</Text>
                <Text className={`mt-0.5 text-[12px] ${M.muted}`}>
                  {userFollowUps.length} {rangeWord}
                  {lateFollowUps > 0 ? ` · ${lateFollowUps} late` : ''}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                <Feather name="tag" size={18} color="#5B4BFF" />
              </View>
              <View className="flex-1">
                <Text className={`text-[15px] font-extrabold ${M.ink}`}>Discounts asked</Text>
                <Text className={`mt-0.5 text-[12px] ${M.muted}`}>
                  {userDiscounts.length} {rangeWord} · {approvedDiscounts} approved
                </Text>
              </View>
            </View>
            <View className="flex-row items-center border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#FDF3E3]">
                <Feather name="repeat" size={18} color="#B45309" />
              </View>
              <View className="flex-1">
                <Text className={`text-[15px] font-extrabold ${M.ink}`}>Old phones bought</Text>
                <Text className={`mt-0.5 text-[12px] ${M.muted}`}>
                  {userOldPhones} {rangeWord}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom Contact / Metadata Card */}
          <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            <View className="flex-row items-center justify-between px-4 py-3.5">
              <Text className={`text-[14px] ${M.muted}`}>Mobile</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>{user?.phoneNumber || 'Not set'}</Text>
            </View>
            <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <Text className={`text-[14px] ${M.muted}`}>Email</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>{user?.email || 'Not set'}</Text>
            </View>
            <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <Text className={`text-[14px] ${M.muted}`}>Joined</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>{formatMonthYear(user?.createdAt)}</Text>
            </View>
            {!!(user?.aadharNumber || user?.panCardNumber) && (
              <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
                <Text className={`text-[14px] ${M.muted}`}>KYC</Text>
                <Text className="text-[13px] font-bold text-[#15803D]">
                  {[user?.aadharNumber ? 'Aadhar' : null, user?.panCardNumber ? 'PAN' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
