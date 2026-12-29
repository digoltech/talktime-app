import { useState } from 'react';
import { useColorScheme } from 'nativewind';
import { usePathname, useRouter } from 'expo-router';
import { Feather, Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { softShadow } from '@/components/search/SearchBar';

type Item = [icon: string, title: string, sub: string, color: string, route: string];

const quick: Item[] = [
  ['add', 'New bill', 'Sell a phone or accessory', '#5B4BFF', '/(tabs)/sales/add'],
  ['swap-horizontal', 'Buy old phone', 'Take a phone from customer', '#B86E00', '/(tabs)/oldPhone/AddOldPhone'],
  [
    'pricetag-outline',
    'Ask discount',
    'Send to manager',
    '#5B4BFF',
    '/(tabs)/sales/discountRequest/AddDiscountRequest',
  ],
  ['person-outline', 'Add customer', 'Save name and number', '#1E8E4A', '/(tabs)/customers/AddCustomer'],
  ['flame-outline', 'Add lead', 'Customer may buy later', '#C62828', '/(tabs)/sales/leads/AddLead'],
  ['call-outline', 'Add follow-up', 'Remind me to call', '#B86E00', '/(tabs)/sales/followups'],
];

type Props = { state: { index: number; routes: { name: string }[] }; role: string | null; badge: number };

export function AppTabBar({ badge, role, state }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const inactiveIconColor = isDark ? '#E5E7EB' : '#15121F';
  const { bottom } = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'quick' | null>(null);
  const current = state.routes[state.index]?.name;
  const home = role === 'ADMIN' ? 'admin-home' : role === 'STORE_MANAGER' ? 'manager-home' : 'employee-home';
  const tabs = [
    { icon: 'home', label: 'Home', name: home },
    { icon: 'box', label: 'Stock', name: 'newPhone' },
    { icon: 'users', label: 'Customers', name: 'customers' },
  ];
  const items = quick;
  const go = (route: string) => {
    setSheet(null);
    router.push(route as any);
  };

  // Search has no bottom bar or quick actions
  if (current === 'search') return null;

  // Bill details and Edit bill are full screen
  if (pathname === '/sales/SaleProfile' || pathname === '/sales/EditSale') return null;

  // The New bill flow is full screen
  if (pathname.startsWith('/sales/add')) return null;

  // Customer profile, new and edit screens are full screen
  if (
    pathname === '/customers/CustomerProfile' ||
    pathname === '/customers/AddCustomer' ||
    pathname === '/customers/EditCustomer' ||
    pathname === '/sales/customers/CustomerProfile' ||
    pathname === '/sales/customers/AddCustomer' ||
    pathname === '/sales/customers/EditCustomer' ||
    pathname.includes('/discountRequest/AddDiscountRequest') ||
    pathname.includes('/discountRequest/DiscountRequestProfile') ||
    pathname.includes('/discountRequest/EditDiscountRequest') ||
    pathname.includes('/Analytics') ||
    pathname.startsWith('/settings/profile') ||
    pathname.startsWith('/settings/edit-profile') ||
    pathname.startsWith('/settings/notifications') ||
    pathname.startsWith('/settings/privacy') ||
    pathname.startsWith('/settings/storage') ||
    pathname.startsWith('/settings/export-jobs') ||
    pathname.startsWith('/settings/help') ||
    pathname.startsWith('/settings/about') ||
    pathname.startsWith('/settings/privacy-policy') ||
    pathname.startsWith('/settings/terms') ||
    pathname.startsWith('/settings/audit-logs') ||
    pathname.includes('/oldPhone/AddOldPhone') ||
    pathname.includes('/oldPhone/OldPhoneProfile') ||
    pathname.includes('/oldPhone/EditOldPhone') ||
    pathname.startsWith('/crm/leads') ||
    pathname.startsWith('/crm/followups') ||
    pathname.startsWith('/crm/campaigns') ||
    pathname.startsWith('/crm/templates') ||
    pathname.startsWith('/crm/activities') ||
    pathname.startsWith('/crm/dashboard/analysis') ||
    pathname.startsWith('/crm/dashboard/rules') ||
    pathname.startsWith('/crm/dashboard/filters') ||
    pathname.startsWith('/sales/leads') ||
    pathname.startsWith('/sales/followups') ||
    pathname.startsWith('/sales/campaigns') ||
    pathname.startsWith('/sales/templates') ||
    pathname.startsWith('/sales/activities') ||
    pathname.startsWith('/sales/analysis')
  ) {
    return null;
  }

  return (
    <View
      className="flex-row items-center px-4 pt-2 bg-[#F3F2F8] dark:bg-gray-950"
      style={{ paddingBottom: bottom + 12 }}
    >
      <View
        style={softShadow}
        className="flex-1 h-[60px] flex-row items-center justify-between px-1.5 rounded-full bg-white dark:bg-gray-900"
      >
        {tabs.map(t => {
          // The Bills list belongs to Home; Tasks belongs to More
          const active =
            (current === t.name || (t.name === home && pathname === '/sales')) && !pathname.includes('/Tasks');
          return (
            <Pressable
              key={t.name}
              accessibilityLabel={t.label}
              onPress={() => go(`/(tabs)/${t.name}`)}
              className={`h-11 flex-row items-center rounded-full ${active ? 'shrink px-3 bg-[#5B4BFF]' : 'px-2'}`}
            >
              {t.icon === 'home' ? (
                <Ionicons name="home" size={21} color={active ? '#FFFFFF' : inactiveIconColor} />
              ) : (
                <Feather name={t.icon as any} size={22} color={active ? '#FFFFFF' : inactiveIconColor} />
              )}
              {active && (
                <Text numberOfLines={1} className="shrink ml-1.5 text-[13px] font-bold text-white">
                  {t.label}
                </Text>
              )}
            </Pressable>
          );
        })}
        <Pressable
          accessibilityLabel="More"
          onPress={() => go('/(tabs)/settings')}
          className={`h-11 flex-row items-center rounded-full ${
            current === 'settings' || current === 'crm' || pathname.includes('/Tasks')
              ? 'shrink px-3 bg-[#5B4BFF]'
              : 'px-2'
          }`}
        >
          <Feather
            name="more-horizontal"
            size={24}
            color={
              current === 'settings' || current === 'crm' || pathname.includes('/Tasks') ? '#FFFFFF' : inactiveIconColor
            }
          />
          {(current === 'settings' || current === 'crm' || pathname.includes('/Tasks')) && (
            <Text numberOfLines={1} className="shrink ml-1.5 text-[13px] font-bold text-white">
              More
            </Text>
          )}
          {badge > 0 && (
            <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full items-center justify-center bg-[#E5383B]">
              <Text className="text-[10px] font-bold text-white">{badge > 99 ? '99+' : badge}</Text>
            </View>
          )}
        </Pressable>
      </View>
      <Pressable
        accessibilityLabel="Quick actions"
        onPress={() => setSheet('quick')}
        className="ml-2 w-[60px] h-[60px] rounded-full items-center justify-center bg-[#5B4BFF]"
      >
        <Feather name="plus" size={30} color="#FFFFFF" />
      </Pressable>

      <Modal visible={!!sheet} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <View className="flex-1 justify-end bg-black/30">
          <Pressable accessibilityLabel="Close" className="flex-1" onPress={() => setSheet(null)} />
          <Animated.View entering={SlideInDown.duration(250)}>
            <View
              className="px-5 pt-3 bg-[#F3F2F8] dark:bg-gray-950"
              style={{ borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingBottom: bottom + 16 }}
            >
              <View className="self-center w-9 h-1 rounded-full bg-gray-300 mb-3" />
              <View className="flex-row items-center justify-between mb-4">
                <Text className="text-xl font-extrabold text-[#15121F] dark:text-white">What do you want to do?</Text>
                <Pressable
                  accessibilityLabel="Close"
                  onPress={() => setSheet(null)}
                  className="w-9 h-9 rounded-full items-center justify-center bg-white dark:bg-gray-800"
                >
                  <Ionicons name="close" size={20} color="#6B6780" />
                </Pressable>
              </View>
              <View className="flex-row flex-wrap justify-between">
                {items.map(([icon, title, sub, color, route]) => (
                  <Pressable
                    key={title}
                    onPress={() => go(route)}
                    className="w-[48%] p-3 mb-3 rounded-3xl bg-white dark:bg-gray-900"
                  >
                    <View
                      className="w-10 h-10 mb-2 rounded-full items-center justify-center"
                      style={{ backgroundColor: `${color}1A` }}
                    >
                      <Ionicons name={icon as any} size={20} color={color} />
                    </View>
                    <Text className="text-[15px] font-bold text-[#15121F] dark:text-white">{title}</Text>
                    <Text className="text-xs text-[#6B6780] dark:text-gray-400">{sub}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}
