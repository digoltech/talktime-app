import { useColorScheme } from 'nativewind';
import { useEffect, useState } from 'react';
import { Tabs, Redirect } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { View, Animated, Text, type ColorValue } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import opsService from '@/services/ops.service';
import ProtectedRoute from '@/components/ProtectedRoute';
import { AppTabBar } from '@/components/navigation/AppTabBar';
import adminTasksService from '@/services/adminTasks.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import notificationsService from '@/services/crm/notifications.service';
import { FullScreenSkeleton } from '@/components/feedback/FullScreenSkeleton';
import { getNotificationPlatform, registerForPushToken, setNotificationHandler } from '@/lib/pushNotifications';

function HighlightedTabIcon({ focused }: { focused: boolean }) {
  const [scale] = useState(() => new Animated.Value(focused ? 1.05 : 1));

  useEffect(() => {
    Animated.spring(scale, {
      friction: 8,
      tension: 300,
      toValue: focused ? 1.05 : 1,
      useNativeDriver: true,
    }).start();
  }, [focused, scale]);

  return (
    <Animated.View
      style={{
        alignItems: 'center',
        backgroundColor: '#6D00D9',
        borderRadius: 20,
        elevation: focused ? 12 : 8,
        height: 40,
        justifyContent: 'center',
        marginBottom: 6,
        shadowColor: '#000',
        shadowOffset: { height: 4, width: 0 },
        shadowOpacity: focused ? 0.4 : 0.3,
        shadowRadius: focused ? 6 : 4,
        transform: [{ scale }],
        width: 40,
      }}
    >
      <MaterialIcons name="add" size={28} color="white" />
    </Animated.View>
  );
}

function TabBarIcon({
  badgeCount = 0,
  color,
  focused,
  name,
}: {
  name: keyof typeof MaterialIcons.glyphMap;
  color: ColorValue;
  focused: boolean;
  badgeCount?: number;
}) {
  const [scale] = useState(() => new Animated.Value(focused ? 1 : 0.9));

  useEffect(() => {
    Animated.spring(scale, {
      friction: 20,
      tension: 300,
      toValue: focused ? 1.1 : 0.9,
      useNativeDriver: true,
    }).start();
  }, [focused, scale]);

  return (
    <View className="items-center justify-center relative">
      <Animated.View style={{ transform: [{ scale }] }}>
        <MaterialIcons name={name} size={focused ? 24 : 24} color={color} style={{ marginBottom: 4 }} />
      </Animated.View>
      {badgeCount > 0 && (
        <View className="absolute -top-1 -right-3 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 items-center justify-center">
          <Text className="text-[10px] text-white font-bold">{badgeCount > 99 ? '99+' : badgeCount}</Text>
        </View>
      )}
    </View>
  );
}

function TabLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { accessToken, isAuthenticated, loading, role } = useAuth();
  const [, setUnreadCount] = useState(0);
  const [pendingTaskCount, setPendingTaskCount] = useState(0);
  const [actionCenterCount, setActionCenterCount] = useState(0);
  const [registeredPushToken, setRegisteredPushToken] = useState<string | null>(null);

  useEffect(() => {
    setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }, []);

  useEffect(() => {
    if (!accessToken) return;

    let mounted = true;
    const loadUnread = async () => {
      try {
        const res = await notificationsService.getUnreadCount<any>({ accessToken });
        if (mounted) setUnreadCount(res.data?.data?.unreadCount || 0);
      } catch {
        if (mounted) setUnreadCount(0);
      }
    };

    loadUnread();
    const timer = setInterval(loadUnread, 60000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;

    let mounted = true;
    const loadActionCenterCount = async () => {
      try {
        const res = await opsService.getActionCenter<any>({ accessToken });
        const items = res.data?.data?.items;
        if (mounted) setActionCenterCount(Array.isArray(items) ? items.length : 0);
      } catch {
        if (mounted) setActionCenterCount(0);
      }
    };

    loadActionCenterCount();
    const timer = setInterval(loadActionCenterCount, 60000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [accessToken]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      if (!accessToken) return;
      if (role !== 'ADMIN' && role !== 'STORE_MANAGER') {
        setPendingTaskCount(0);
        return;
      }

      let mounted = true;
      const loadPendingTasks = async () => {
        try {
          const res = await adminTasksService.list<any>({ includeResolved: true }, { accessToken });
          const tasks = (res.data?.data || []) as { status?: string }[];
          const activeCount = tasks.filter(task => task.status === 'PENDING' || task.status === 'IN_PROGRESS').length;
          if (mounted) setPendingTaskCount(activeCount || 0);
        } catch {
          if (mounted) setPendingTaskCount(0);
        }
      };

      loadPendingTasks();
      const timer = setInterval(loadPendingTasks, 60000);
      return () => {
        mounted = false;
        clearInterval(timer);
      };
    });
  }, [accessToken, role]);

  useEffect(() => {
    if (!accessToken || registeredPushToken) return;
    let mounted = true;

    const registerPush = async () => {
      try {
        const token = await registerForPushToken();
        if (!token) return;
        await notificationsService.registerDevice(
          {
            platform: getNotificationPlatform(),
            token,
          },
          { accessToken },
        );
        if (mounted) setRegisteredPushToken(token);
      } catch (error) {
        if (__DEV__) {
          console.log('Push registration failed', error);
        }
      }
    };

    void registerPush();
    return () => {
      mounted = false;
    };
  }, [accessToken, registeredPushToken]);

  if (loading) return <FullScreenSkeleton showHeader={false} />;
  if (!isAuthenticated) return <Redirect href="/auth/login" />;

  const isAdmin = role === 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const isManager = role === 'STORE_MANAGER';

  const commonOpts = {
    headerShown: false,
    tabBarActiveTintColor: '#6D00D9', // Brand Purple for active text/icon
    tabBarInactiveTintColor: isDark ? '#9CA3AF' : '#6B7280',
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: '400' as const,
      marginTop: 4,
    },
    tabBarShowLabel: true,
    tabBarStyle: {
      backgroundColor: isDark ? 'rgba(31, 41, 55, 0.98)' : '#ffffff',
      borderTopColor: isDark ? '#374151' : '#F3F4F6',
      borderTopWidth: 0,
      elevation: 0,
      height: 80,
      paddingBottom: 10,
      paddingTop: 10,
    },
  };

  return (
    <ProtectedRoute>
      <Tabs
        screenOptions={commonOpts}
        tabBar={({ state }) => <AppTabBar state={state} role={role} badge={accessToken ? actionCenterCount : 0} />}
      >
        <Tabs.Screen
          name="admin-home"
          options={{
            href: isAdmin ? '/(tabs)/admin-home' : null,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon
                name="dashboard"
                color={color}
                focused={focused}
                badgeCount={isAdmin ? pendingTaskCount : 0}
              />
            ),
            title: 'Home',
          }}
          redirect={!isAdmin}
        />
        <Tabs.Screen
          name="manager-home"
          options={{
            href: isManager ? '/(tabs)/manager-home' : null,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="store" color={color} focused={focused} badgeCount={isManager ? pendingTaskCount : 0} />
            ),
            title: 'Home',
          }}
          redirect={!isManager}
        />
        <Tabs.Screen
          name="employee-home"
          options={{
            href: isEmployee ? '/(tabs)/employee-home' : null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="home" color={color} focused={focused} />,
            title: 'Home',
          }}
          redirect={!isEmployee}
        />

        <Tabs.Screen
          name="newPhone"
          options={{
            href: isEmployee ? '/(tabs)/newPhone' : null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="phone-android" color={color} focused={focused} />,
            title: 'New',
          }}
        />

        <Tabs.Screen
          name="oldPhone"
          options={{
            href: isEmployee ? '/(tabs)/oldPhone' : null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="smartphone" color={color} focused={focused} />,
            title: 'Old',
          }}
        />

        {isEmployee && (
          <Tabs.Screen
            name="quick-action"
            options={{
              href: '/(tabs)/quick-action',
              tabBarIcon: ({ focused }) => <HighlightedTabIcon focused={focused} />,
              tabBarLabel: ({ focused }) => (
                <Text
                  style={{
                    color: focused ? '#6D00D9' : isDark ? '#9CA3AF' : '#6B7280',
                    fontSize: 11,
                    fontWeight: '600',
                    marginTop: 6,
                  }}
                >
                  Action
                </Text>
              ),
            }}
          />
        )}

        <Tabs.Screen
          name="sales"
          options={{
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="receipt" color={color} focused={focused} />,
            title: 'Sales',
          }}
        />

        <Tabs.Screen
          name="customers"
          options={{
            href: null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="people" color={color} focused={focused} />,
            title: 'Customers',
          }}
        />

        <Tabs.Screen
          name="purchase"
          options={{
            href: isManager || isAdmin ? '/(tabs)/oldPhone' : null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="shopping-cart" color={color} focused={focused} />,
            title: 'Purchase',
          }}
        />

        {(isManager || isAdmin) && (
          <Tabs.Screen
            name="quick-action"
            options={{
              href: '/(tabs)/quick-action',
              tabBarIcon: ({ focused }) => <HighlightedTabIcon focused={focused} />,
              tabBarLabel: ({ focused }) => (
                <Text
                  style={{
                    color: focused ? '#6D00D9' : isDark ? '#9CA3AF' : '#6B7280',
                    fontSize: 11,
                    fontWeight: '600',
                    marginTop: 6,
                  }}
                >
                  Action
                </Text>
              ),
            }}
          />
        )}

        <Tabs.Screen
          name="stores"
          options={{
            href: isAdmin || isManager ? '/(tabs)/stores' : null,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="business" color={color} focused={focused} />,
            title: 'Stores',
          }}
          redirect={isEmployee}
        />

        <Tabs.Screen
          name="crm"
          options={{
            href: '/(tabs)/crm' as any,
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="track-changes" color={color} focused={focused} />,
            title: 'CRM',
          }}
          redirect={false}
        />

        <Tabs.Screen
          name="users"
          options={{
            href: null,
          }}
        />

        <Tabs.Screen
          name="settings"
          options={{
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="settings" color={color} focused={focused} />,
            title: 'Settings',
          }}
        />
        {/* Opened from the home search bar; not a tab. Keep it last so it is never the first route */}
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>
    </ProtectedRoute>
  );
}

export default TabLayout;
