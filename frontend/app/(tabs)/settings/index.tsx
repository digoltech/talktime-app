import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import opsService from '@/services/ops.service';
import usersService from '@/services/users.service';
import oldPhoneService from '@/services/oldPhone.service';
import discountRequestService from '@/services/discountRequest.service';

export default function MoreScreen() {
  const router = useRouter();
  const { accessToken, logout, role } = useAuth();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [user, setUser] = useState<any>(null);
  const [counts, setCounts] = useState({ action: 0, discounts: 0, oldPhones: 0 });
  const [confirmLogout, setConfirmLogout] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      let active = true;
      Promise.allSettled([
        usersService.get<any>('/users/me', undefined, { accessToken }),
        oldPhoneService.list<any>({ limit: 1, page: 1, purchaseStatus: 'PENDING' }, { accessToken }),
        discountRequestService.get<any>(
          '/discountRequests',
          { params: { limit: 1, status: 'PENDING' } },
          { accessToken },
        ),
        opsService.getActionCenter<any>({ accessToken }),
      ]).then(([uRes, oldRes, discRes, actRes]) => {
        if (!active) return;
        if (uRes.status === 'fulfilled') {
          const u = uRes.value.data?.data?.user ?? uRes.value.data?.user ?? uRes.value.data?.data ?? uRes.value.data;
          setUser(u);
        }
        const oldCount = oldRes.status === 'fulfilled' ? Number(oldRes.value.data?.total ?? 0) : 0;
        const discCount = discRes.status === 'fulfilled' ? Number(discRes.value.data?.total ?? 0) : 0;
        const actItems = actRes.status === 'fulfilled' ? (actRes.value.data?.data?.items ?? []) : [];
        setCounts({
          action: Array.isArray(actItems) ? actItems.length : 0,
          discounts: discCount,
          oldPhones: oldCount,
        });
      });
      return () => {
        active = false;
      };
    }, [accessToken]),
  );

  const isManagerOrAdmin = role === 'ADMIN' || role === 'STORE_MANAGER';
  const roleText = role === 'ADMIN' ? 'Owner' : role === 'STORE_MANAGER' ? 'Manager' : 'Staff';
  const reportsRoute = role === 'ADMIN' ? '/(tabs)/admin-home/Analytics' : '/(tabs)/manager-home/Analytics';
  const tasksRoute = role === 'ADMIN' ? '/(tabs)/admin-home/Tasks' : '/(tabs)/manager-home/Tasks';

  const handleLogout = async () => {
    if (!confirmLogout) {
      setConfirmLogout(true);
      return;
    }
    await logout();
    router.replace('/auth/login');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Text className={`mb-4 text-[28px] font-extrabold ${M.ink}`}>More</Text>

        {/* Profile card */}
        <Pressable
          onPress={() => router.push('/(tabs)/settings/profile')}
          style={M.soft}
          className="mb-5 flex-row items-center rounded-[24px] bg-white p-4 dark:bg-gray-900"
        >
          <View className="mr-3.5 h-12 w-12 items-center justify-center rounded-full bg-[#EEECFF]">
            <Text className="text-[16px] font-extrabold text-[#5B4BFF]">{M.initials(user?.name || 'User')}</Text>
          </View>
          <View className="mr-2 min-w-0 flex-1">
            <Text numberOfLines={1} className={`text-[17px] font-extrabold ${M.ink}`}>
              {user?.name || 'My Profile'}
            </Text>
            <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${M.muted}`}>
              {roleText}
              {user?.store?.name ? ` · ${user.store.name}` : ''}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color="#C3C0D0" />
        </Pressable>

        {/* Work */}
        <Text className={`mb-2.5 text-[17px] font-extrabold ${M.ink}`}>Work</Text>
        <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreMenuRow
            isFirst
            icon="file-text"
            title="Bills"
            subtitle="All sales"
            onPress={() => router.push('/(tabs)/sales')}
          />
          <M.MoreMenuRow
            icon="repeat"
            iconBg="bg-[#FDF3E3] dark:bg-amber-950/50"
            iconColor="#B45309"
            title="Old phones"
            subtitle="Buy and price"
            badge={counts.oldPhones}
            badgeTone="amber"
            onPress={() => router.push('/(tabs)/oldPhone')}
          />
          <M.MoreMenuRow
            icon="tag"
            title="Discounts"
            subtitle="Ask and approve"
            badge={counts.discounts}
            onPress={() => router.push('/(tabs)/sales/discountRequest')}
          />
          <M.MoreMenuRow
            icon="trending-up"
            iconBg="bg-[#FDECEC] dark:bg-rose-950/50"
            iconColor="#D93025"
            title="CRM"
            subtitle="Leads, follow-ups, offers"
            onPress={() => router.push('/(tabs)/crm')}
          />
          <M.MoreMenuRow
            icon="check-square"
            iconBg="bg-[#E8F8EE] dark:bg-emerald-950/50"
            iconColor="#15803D"
            title="Action center"
            subtitle="Things waiting for you"
            badge={counts.action}
            badgeTone="red"
            onPress={() => router.push('/(tabs)/settings/action-center' as any)}
          />
        </View>

        {/* Manage */}
        <Text className={`mb-2.5 text-[17px] font-extrabold ${M.ink}`}>Manage</Text>
        <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          {isManagerOrAdmin && (
            <>
              <M.MoreMenuRow
                isFirst
                icon="bar-chart-2"
                iconBg="bg-[#F3F2F8] dark:bg-gray-800"
                iconColor={isDark ? '#FFFFFF' : '#15121F'}
                title="Reports"
                subtitle="Sales and stock"
                onPress={() => router.push(reportsRoute as any)}
              />
              <M.MoreMenuRow
                icon="shopping-bag"
                iconBg="bg-[#F3F2F8] dark:bg-gray-800"
                iconColor={isDark ? '#FFFFFF' : '#15121F'}
                title="Stores"
                subtitle="Branches and WhatsApp"
                onPress={() => router.push('/(tabs)/stores')}
              />
              <M.MoreMenuRow
                icon="users"
                iconBg="bg-[#F3F2F8] dark:bg-gray-800"
                iconColor={isDark ? '#FFFFFF' : '#15121F'}
                title="Staff"
                subtitle="Team and roles"
                onPress={() => router.push('/(tabs)/users')}
              />
              <M.MoreMenuRow
                icon="clipboard"
                iconBg="bg-[#F3F2F8] dark:bg-gray-800"
                iconColor={isDark ? '#FFFFFF' : '#15121F'}
                title="Tasks"
                subtitle="Assign and track work"
                onPress={() => router.push(tasksRoute as any)}
              />
            </>
          )}
          <M.MoreMenuRow
            isFirst={!isManagerOrAdmin}
            icon="download"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Downloads"
            subtitle="Excel exports"
            onPress={() => router.push('/(tabs)/settings/export-jobs')}
          />
          {isManagerOrAdmin && (
            <M.MoreMenuRow
              icon="clock"
              iconBg="bg-[#F3F2F8] dark:bg-gray-800"
              iconColor={isDark ? '#FFFFFF' : '#15121F'}
              title="Change history"
              subtitle="Audit trail"
              onPress={() => router.push('/(tabs)/settings/audit-logs' as any)}
            />
          )}
        </View>

        {/* Settings */}
        <Text className={`mb-2.5 text-[17px] font-extrabold ${M.ink}`}>Settings</Text>
        <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreMenuRow
            isFirst
            icon="bell"
            iconBg="bg-[#FDF3E3] dark:bg-amber-950/50"
            iconColor="#B45309"
            title="Notifications"
            subtitle="Alerts and quiet time"
            onPress={() => router.push('/(tabs)/settings/notifications')}
          />
          <M.MoreMenuRow
            icon="shield"
            title="Privacy"
            subtitle="Lock, password, devices"
            onPress={() => router.push('/(tabs)/settings/privacy')}
          />
          <M.MoreMenuRow
            icon="hard-drive"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Storage"
            subtitle="Cache and offline files"
            onPress={() => router.push('/(tabs)/settings/storage')}
          />
          <M.MoreMenuRow
            icon="help-circle"
            iconBg="bg-[#E8F8EE] dark:bg-emerald-950/50"
            iconColor="#15803D"
            title="Help"
            subtitle="Support and guides"
            onPress={() => router.push('/(tabs)/settings/help')}
          />
          <M.MoreMenuRow
            icon="info"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="About"
            subtitle="Version 2.0.0"
            onPress={() => router.push('/(tabs)/settings/about')}
          />
          <M.MoreSwitchRow
            icon="moon"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Dark mode"
            value={isDark}
            onValueChange={val => setColorScheme(val ? 'dark' : 'light')}
          />
        </View>

        <Pressable
          onPress={() => void handleLogout()}
          style={M.soft}
          className="h-13 flex-row items-center justify-center rounded-full bg-[#FDECEC] py-3.5"
        >
          <Feather name="log-out" size={17} color="#D93025" />
          <Text className="ml-2 text-[15px] font-bold text-[#D93025]">
            {confirmLogout ? 'Tap again to log out' : 'Log out'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
