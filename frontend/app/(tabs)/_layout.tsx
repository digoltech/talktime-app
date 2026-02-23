import { useColorScheme } from 'nativewind';
import { Tabs, useRouter, Redirect } from 'expo-router';
import { useRef, useEffect } from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { View, Animated, Text } from 'react-native';
import ProtectedRoute from '@/components/ProtectedRoute';
import { FullScreenSkeleton } from '@/components/feedback/FullScreenSkeleton';
import { useAuth } from '@/context/AuthContext';

function HighlightedTabIcon({ focused }: { focused: boolean }) {
  const scale = useRef(new Animated.Value(focused ? 1.05 : 1)).current;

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
        transform: [{ scale }],
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#6D00D9',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 6,
        elevation: focused ? 12 : 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: focused ? 0.4 : 0.3,
        shadowRadius: focused ? 6 : 4,
      }}
    >
      <MaterialIcons name="add" size={28} color="white" />
    </Animated.View>
  );
}

function TabBarIcon({
  color,
  focused,
  name,
}: {
  name: keyof typeof MaterialIcons.glyphMap;
  color: string;
  focused: boolean;
}) {
  const scale = useRef(new Animated.Value(focused ? 1 : 0.9)).current;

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
    </View>
  );
}

function TabLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { role, isAuthenticated, loading } = useAuth();

  if (loading) return <FullScreenSkeleton showHeader={false} />;
  if (!isAuthenticated) return <Redirect href="/auth/login" />;

  const isAdmin = role === 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const isManager = role === 'STORE_MANAGER';

  const commonOpts = {
    headerShown: false,
    tabBarActiveTintColor: '#6D00D9', // Brand Purple for active text/icon
    tabBarInactiveTintColor: isDark ? '#9CA3AF' : '#6B7280',
    tabBarShowLabel: true,
    tabBarStyle: {
      backgroundColor: isDark ? 'rgba(31, 41, 55, 0.98)' : '#ffffff',
      borderTopWidth: 0,
      elevation: 0,
      height: 80,
      paddingBottom: 10,
      paddingTop: 10,
      borderTopColor: isDark ? '#374151' : '#F3F4F6',
    },
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: '400' as const,
      marginTop: 4,
    },
  };

  return (
    <ProtectedRoute>
      <Tabs screenOptions={commonOpts}>
        <Tabs.Screen
          name="admin-home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="dashboard" color={color} focused={focused} />,
            href: isAdmin ? '/(tabs)/admin-home' : null,
          }}
          redirect={!isAdmin}
        />
        <Tabs.Screen
          name="manager-home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="store" color={color} focused={focused} />,
            href: isManager ? '/(tabs)/manager-home' : null,
          }}
          redirect={!isManager}
        />
        <Tabs.Screen
          name="employee-home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="home" color={color} focused={focused} />,
            href: isEmployee ? '/(tabs)/employee-home' : null,
          }}
          redirect={!isEmployee}
        />

        <Tabs.Screen
          name="newPhone"
          options={{
            title: 'New',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="phone-android" color={color} focused={focused} />,
            href: isEmployee ? '/(tabs)/newPhone' : null,
          }}
        />

        <Tabs.Screen
          name="oldPhone"
          options={{
            title: 'Old',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="smartphone" color={color} focused={focused} />,
            href: isEmployee ? '/(tabs)/oldPhone' : null,
          }}
        />

        {isEmployee && (
          <Tabs.Screen
            name="quick-action"
            options={{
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
              tabBarIcon: ({ focused }) => <HighlightedTabIcon focused={focused} />,
              href: '/(tabs)/quick-action',
            }}
          />
        )}

        <Tabs.Screen
          name="sales"
          options={{
            title: 'Sales',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="receipt" color={color} focused={focused} />,
          }}
        />

        <Tabs.Screen
          name="customers"
          options={{
            title: 'Customers',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="people" color={color} focused={focused} />,
            href: isEmployee ? ('/(tabs)/customers' as any) : null,
          }}
        />

        <Tabs.Screen
          name="purchase"
          options={{
            title: 'Purchase',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="shopping-cart" color={color} focused={focused} />,
            href: isManager || isAdmin ? '/(tabs)/oldPhone' : null,
          }}
        />

        {(isManager || isAdmin) && (
          <Tabs.Screen
            name="quick-action"
            options={{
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
              tabBarIcon: ({ focused }) => <HighlightedTabIcon focused={focused} />,
              href: '/(tabs)/quick-action',
            }}
          />
        )}

        <Tabs.Screen
          name="stores"
          options={{
            title: 'Stores',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="business" color={color} focused={focused} />,
            href: isAdmin || isManager ? '/(tabs)/stores' : null,
          }}
          redirect={isEmployee}
        />

        <Tabs.Screen
          name="users"
          options={{
            title: 'Users',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="people" color={color} focused={focused} />,
            href: isAdmin || isManager ? '/(tabs)/users' : null,
          }}
          redirect={isEmployee}
        />

        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ color, focused }) => <TabBarIcon name="settings" color={color} focused={focused} />,
          }}
        />
      </Tabs>
    </ProtectedRoute>
  );
}

export default TabLayout;
