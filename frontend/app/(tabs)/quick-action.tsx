import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  FlatList,
  Image,
  TouchableOpacity,
  Keyboard,
  Animated,
} from 'react-native';

import api from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';

// --- Types ---
type SearchCategory = 'all' | 'newPhone' | 'oldPhone' | 'customer' | 'employee' | 'sale' | 'store';

interface SearchResult {
  type: string;
  title: string;
  image?: string;
  id: string | number;
  priceText?: string;
  primaryDetail?: string;
  secondaryDetail?: string;
}

export default function QuickAction() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const inputRef = useRef<TextInput>(null);

  // --- State ---
  const [committedQuery, setCommittedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  // --- Animation ---
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const searchBarScale = useRef(new Animated.Value(1)).current;
  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 700,
    minLength: 2,
    onDebouncedChange: setCommittedQuery,
  });

  // --- Configuration ---
  const quickActions = [
    {
      color: 'bg-blue-500',
      icon: 'smartphone',
      iconLib: MaterialIcons,
      key: 'newPhone',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/newPhone',
      subtitle: 'Add Inventory',
      title: 'New Phone',
    },
    {
      color: 'bg-purple-500',
      icon: 'phonelink-erase',
      iconLib: MaterialIcons,
      key: 'oldPhone',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/oldPhone/AddOldPhone',
      subtitle: 'Trade-In / Used',
      title: 'Old Phone',
    },
    {
      color: 'bg-emerald-500',
      icon: 'point-of-sale',
      iconLib: MaterialIcons,
      key: 'sale',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/sales/add',
      subtitle: 'Checkout',
      title: 'New Sale',
    },
    {
      color: 'bg-yellow-500',
      icon: 'person-add-alt',
      iconLib: MaterialIcons,
      key: 'lead',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/sales/leads/AddLead',
      subtitle: 'Add Lead',
      title: 'New Lead',
    },
    {
      color: 'bg-teal-500',
      icon: 'event-note',
      iconLib: MaterialIcons,
      key: 'followup',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/sales/followups',
      subtitle: 'Today Queue',
      title: 'Follow-ups',
    },
    {
      color: 'bg-orange-500',
      icon: 'person-add',
      iconLib: MaterialIcons,
      key: 'customer',
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/customers/AddCustomer',
      subtitle: 'Add Customer',
      title: 'Customer',
    },
    {
      color: 'bg-rose-500',
      icon: 'badge',
      iconLib: MaterialIcons,
      key: 'employee',
      roles: ['ADMIN'],
      route: '/(tabs)/users/AddUser',
      subtitle: 'Onboard Staff',
      title: 'Employee',
    },
    {
      color: 'bg-indigo-500',
      icon: 'store',
      iconLib: MaterialIcons,
      key: 'store',
      roles: ['ADMIN'],
      route: '/(tabs)/stores/AddStore',
      subtitle: 'Expand Branch',
      title: 'New Store',
    },
  ];

  const searchCategories: { id: SearchCategory; label: string; icon: any }[] = [
    { icon: 'apps', id: 'all', label: 'All' },
    { icon: 'phone-iphone', id: 'newPhone', label: 'New Phones' },
    { icon: 'smartphone', id: 'oldPhone', label: 'Old Phones' },
    { icon: 'people', id: 'customer', label: 'Customers' },
    { icon: 'receipt', id: 'sale', label: 'Sales' },
    { icon: 'badge', id: 'employee', label: 'Employees' },
    ...(role === 'ADMIN' ? [{ icon: 'store', id: 'store' as const, label: 'Stores' }] : []),
  ];

  // --- Search Logic ---
  const performSearch = async (searchTerm: string, category: SearchCategory) => {
    if (!searchTerm.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    fadeAnim.setValue(0);

    try {
      const cleanSearchTerm = searchTerm.trim().toLowerCase();
      let combinedResults: SearchResult[] = [];

      const promises = [];

      if (category === 'all' || category === 'newPhone') {
        promises.push(
          api
            .get(`/newPhones?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              (res.data.newPhones || []).map((item: any) => ({
                id: item.id,
                image: item.basePhoto,
                priceText:
                  item.basePrice != null
                    ? `₹ ${Number(item.basePrice).toLocaleString('en-IN', {
                        maximumFractionDigits: 2,
                        minimumFractionDigits: 0,
                      })}`
                    : undefined,
                primaryDetail: [item.baseRam ? `${item.baseRam} RAM` : '', item.baseStorage, item.baseColor]
                  .filter(Boolean)
                  .join(', '),
                secondaryDetail: item.store ? `${item.store.name} (ID: ${item.store.id}) | Stock: ${item.totalStock ?? 0}` : undefined,
                title: `${item.brand || ''} ${item.model || ''}`.trim(),
                type: 'New Phone',
              })),
            )
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'oldPhone') {
        promises.push(
          api
            .get(`/oldPhones?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              (res.data.oldPhones || []).map((item: any) => {
                const hasPrice =
                  item.finalPurchasePrice !== null &&
                  item.finalPurchasePrice !== undefined &&
                  !Number.isNaN(Number(item.finalPurchasePrice)) &&
                  Number(item.finalPurchasePrice) > 0;

                return {
                  id: item.id,
                  image: item.photos?.[0],
                  priceText: hasPrice
                    ? `₹ ${Number(item.finalPurchasePrice).toLocaleString('en-IN', {
                        maximumFractionDigits: 2,
                        minimumFractionDigits: 0,
                      })}`
                    : 'Price Pending',
                  primaryDetail: [item.ram ? `${item.ram} RAM` : '', item.storage ? `${item.storage} Storage` : '', item.color]
                    .filter(Boolean)
                    .join(', '),
                  secondaryDetail: item.store ? `${item.store.name} (ID: ${item.store.id})` : undefined,
                  title: `${item.brand || ''} ${item.model || ''}`.trim(),
                  type: 'Old Phone',
                };
              }),
            )
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'customer') {
        promises.push(
          api
            .get(`/customers?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              (res.data.customers || []).map((item: any) => ({
                id: item.id,
                primaryDetail: item.phoneNumber || item.phone || undefined,
                secondaryDetail: [item.city, item.preferredPaymentMethod].filter(Boolean).join(' • ') || undefined,
                title: item.name || `Customer #${item.id}`,
                type: 'Customer',
              })),
            )
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'sale') {
        promises.push(
          api
            .get(`/sales?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              (res.data.sales || []).map((item: any) => ({
                id: item.id,
                priceText: item.totalPrice != null ? `₹${Number(item.totalPrice).toLocaleString('en-IN')}` : undefined,
                primaryDetail: item.store ? `Store: ${item.store.name} (#${item.store.id})` : undefined,
                secondaryDetail: [item.paymentMethod, item.status].filter(Boolean).join(' • ') || undefined,
                title: item.customer?.name || `Sale #${item.id}`,
                type: 'Sale',
              })),
            )
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'employee') {
        promises.push(
          api
            .get(
              role === 'ADMIN' ? `/users?search=${encodeURIComponent(cleanSearchTerm)}` : `/users/store/${storeId ?? ''}?search=${encodeURIComponent(cleanSearchTerm)}`,
              {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              ((res.data.users || res.data.data || []) as any[]).map((item: any) => ({
                id: item.id,
                primaryDetail: item.role ? item.role.replaceAll('_', ' ') : item.email || undefined,
                secondaryDetail:
                  [item.storeName ? `${item.storeName}` : '', item.phoneNumber || '']
                    .filter(Boolean)
                    .join(' • ') || undefined,
                title: item.name || `User #${item.id}`,
                type: 'Employee',
              })),
            )
            .catch(() => []),
        );
      }
      if ((category === 'all' || category === 'store') && role === 'ADMIN') {
        promises.push(
          api
            .get(`/stores?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res =>
              ((res.data.data || []) as any[]).map((item: any) => ({
                id: item.id,
                primaryDetail: [item.city, item.state].filter(Boolean).join(', ') || undefined,
                secondaryDetail:
                  [item.address, item.phoneNumber ? `Phone: ${item.phoneNumber}` : '']
                    .filter(Boolean)
                    .join(' • ') || undefined,
                title: item.name || `Store #${item.id}`,
                type: 'Store',
              })),
            )
            .catch(() => []),
        );
      }

      const responses = await Promise.all(promises);
      combinedResults = responses.flat();
      setResults(combinedResults);

      Animated.timing(fadeAnim, {
        duration: 300,
        toValue: 1,
        useNativeDriver: true,
      }).start();
    } catch (error) {
      console.error('Search failed', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSearching) {
      setResults([]);
      setLoading(false);
      return;
    }

    const trimmedInput = searchInput.trim();

    if (!trimmedInput) {
      setResults([]);
      setLoading(false);
      return;
    }

    if (trimmedInput.length < 2) {
      if (!committedQuery) {
        setResults([]);
        setLoading(false);
      }
      return;
    }

    if (committedQuery) {
      void performSearch(committedQuery, activeCategory);
    }
  }, [activeCategory, committedQuery, isSearching, role, searchInput, storeId]);

  // --- Handlers ---
  const handleFocus = () => {
    setIsSearching(true);
    Animated.spring(searchBarScale, {
      friction: 8,
      toValue: 1.02,
      useNativeDriver: true,
    }).start();
  };

  const handleCancelSearch = () => {
    setIsSearching(false);
    resetSearch('');
    setResults([]);
    setActiveCategory('all');
    Keyboard.dismiss();
    Animated.spring(searchBarScale, {
      friction: 8,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const handleResultPress = (item: SearchResult) => {
    if (item.type === 'New Phone') router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${item.id}`);
    if (item.type === 'Old Phone') router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${item.id}`);
    if (item.type === 'Customer') router.push(`/(tabs)/customers/CustomerProfile?id=${item.id}`);
    if (item.type === 'Sale') router.push(`/(tabs)/sales/SaleProfile?id=${item.id}`);
    if (item.type === 'Employee') router.push(`/(tabs)/users/UserProfile?id=${item.id}`);
    if (item.type === 'Store') router.push(`/(tabs)/stores/StoreProfile?id=${item.id}`);
  };

  // --- Render Helpers ---
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'New Phone':
        return 'smartphone';
      case 'Old Phone':
        return 'phonelink-erase';
      case 'Customer':
        return 'person';
      case 'Sale':
        return 'receipt';
      case 'Employee':
        return 'badge';
      case 'Store':
        return 'store';
      default:
        return 'search';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'New Phone':
        return { bg: 'bg-blue-500/10', icon: '#3B82F6', text: 'text-blue-600 dark:text-blue-400' };
      case 'Old Phone':
        return { bg: 'bg-purple-500/10', icon: '#A855F7', text: 'text-purple-600 dark:text-purple-400' };
      case 'Customer':
        return { bg: 'bg-orange-500/10', icon: '#F97316', text: 'text-orange-600 dark:text-orange-400' };
      case 'Sale':
        return { bg: 'bg-emerald-500/10', icon: '#10B981', text: 'text-emerald-600 dark:text-emerald-400' };
      case 'Employee':
        return { bg: 'bg-amber-500/10', icon: '#F59E0B', text: 'text-amber-600 dark:text-amber-400' };
      case 'Store':
        return { bg: 'bg-indigo-500/10', icon: '#6366F1', text: 'text-indigo-600 dark:text-indigo-400' };
      default:
        return { bg: 'bg-gray-500/10', icon: '#6B7280', text: 'text-gray-600' };
    }
  };

  const renderQuickActions = () => {
    const visibleActions = quickActions.filter(a => a.roles.includes(role as any));

    return (
      <View className="flex-row flex-wrap justify-between px-5 pt-2">
        {visibleActions.map(action => (
          <Pressable
            key={action.key}
            onPress={() => router.push(action.route as any)}
            className="w-[48%] mb-4 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-300 dark:border-gray-800 active:scale-95"
          >
            <View className={`w-12 h-12 rounded-xl ${action.color} items-center justify-center mb-3 `}>
              <action.iconLib name={action.icon as any} size={24} color="white" />
            </View>
            <Text className="text-base font-bold text-gray-900 dark:text-white mb-1">{action.title}</Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 font-medium">{action.subtitle}</Text>
          </Pressable>
        ))}
      </View>
    );
  };

  const renderFilterChips = () => (
    <View className="my-0 flex-row flex-wrap px-3 py-4">
      {searchCategories.map(cat => {
        const isActive = activeCategory === cat.id;
        return (
          <TouchableOpacity
            key={cat.id}
            onPress={() => setActiveCategory(cat.id)}
            className={`mr-2 my-2 px-4 py-3 rounded-full flex-row items-center active:scale-95 ${
              isActive
                ? 'bg-purple-600 dark:bg-purple-500'
                : 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700'
            }`}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name={cat.icon}
              size={16}
              color={isActive ? '#fff' : isDark ? '#9CA3AF' : '#6B7280'}
              style={{ marginRight: 6 }}
            />
            <Text className={`text-sm font-semibold ${isActive ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      {/* --- HEADER --- */}
      <View className="px-5 pt-4 pb-3">
        {!isSearching && (
          <View className="mb-4">
            <Text className="text-3xl font-bold text-gray-900 dark:text-white">Quick Actions</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">Search or create something new</Text>
          </View>
        )}

        {/* --- ENHANCED SEARCH BAR --- */}
        <Animated.View style={{ transform: [{ scale: searchBarScale }] }}>
          <View
            className={`flex-row items-center bg-white dark:bg-gray-900 rounded-2xl px-4 py-3.5 ${
              isSearching
                ? 'border-2 border-purple-500 dark:border-purple-400'
                : 'border border-gray-200 dark:border-gray-800'
            }`}
          >
            <MaterialIcons name="search" size={22} color={isSearching ? '#A855F7' : isDark ? '#9CA3AF' : '#6B7280'} />
            <TextInput
              ref={inputRef}
              className="flex-1 ml-3 text-base text-gray-900 dark:text-white"
              placeholder="Search phones, customers, sales..."
              placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
              value={searchInput}
              onChangeText={handleSearchInput}
              onFocus={handleFocus}
              returnKeyType="search"
              autoCapitalize="none"
            />

            {searchInput.length > 0 && (
              <Pressable onPress={() => resetSearch('')} hitSlop={10} className="mr-2">
                <MaterialIcons name="close" size={20} color="#9CA3AF" />
              </Pressable>
            )}

            {isSearching && (
              <Pressable onPress={handleCancelSearch} hitSlop={10} className="ml-0 px-1 py-1">
                <Text className="text-[13px] font-extrabold text-red-600 dark:text-red-400">
                  CANCEL
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </View>

      {/* --- CONTENT AREA --- */}
      {isSearching ? (
        <View className="flex-1 px-0 pt-0">
          {renderFilterChips()}

          {loading ? (
            <View className="flex-1 px-4">
              <ListSkeleton rows={5} />
            </View>
          ) : (
            <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
              <FlatList
                data={results}
                keyExtractor={(item, idx) => `${item.type}-${item.id}-${idx}`}
                contentContainerStyle={{ paddingBottom: 100, paddingHorizontal: 20, paddingTop: 4 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => {
                  const typeStyle = getTypeColor(item.type);
                  return (
                    <TouchableOpacity
                      onPress={() => handleResultPress(item)}
                      className="bg-white dark:bg-gray-900 mb-3 p-4 rounded-2xl flex-row items-center border border-gray-100 dark:border-gray-800 active:scale-98"
                    >
                      {/* Icon/Image Container */}
                      <View
                        className={`w-12 h-12 rounded-xl ${typeStyle.bg} items-center justify-center mr-3.5 overflow-hidden`}
                      >
                        {item.image ? (
                          <Image source={{ uri: item.image }} className="w-full h-full" resizeMode="cover" />
                        ) : (
                          <MaterialIcons name={getTypeIcon(item.type) as any} size={22} color={typeStyle.icon} />
                        )}
                      </View>

                      {/* Text Content */}
                      <View className="flex-1 mr-2">
                        <Text className="text-[15px] font-bold text-gray-900 dark:text-white mb-1" numberOfLines={1}>
                          {item.title}
                        </Text>
                        {!!item.priceText && (
                          <Text className="text-sm font-extrabold text-gray-900 dark:text-white mb-0.5" numberOfLines={1}>
                            {item.priceText}
                          </Text>
                        )}
                        {!!item.primaryDetail && (
                          <Text className="text-xs text-gray-600 dark:text-gray-300 font-medium" numberOfLines={1}>
                            {item.primaryDetail}
                          </Text>
                        )}
                        {!!item.secondaryDetail && (
                          <Text className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5" numberOfLines={1}>
                            {item.secondaryDetail}
                          </Text>
                        )}
                      </View>

                      {/* Type Badge & Arrow */}
                      <View className="items-end">
                        <View className={`px-2 py-1 rounded-lg ${typeStyle.bg} mb-1.5`}>
                          <Text className={`text-[10px] font-bold ${typeStyle.text} uppercase tracking-wide`}>
                            {item.type}
                          </Text>
                        </View>
                        <MaterialIcons name="chevron-right" size={20} color={isDark ? '#4B5563' : '#D1D5DB'} />
                      </View>
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={
                  <View className="items-center justify-center py-24">
                    <View className="w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center mb-4">
                      <MaterialIcons name="search-off" size={36} color={isDark ? '#4B5563' : '#D1D5DB'} />
                    </View>
                    <Text className="text-gray-900 dark:text-white font-semibold text-base mb-1">
                      {searchInput.trim().length < 2 ? 'Start typing to search' : 'No results found'}
                    </Text>
                    <Text className="text-gray-400 text-sm">
                      {searchInput.trim().length < 2 ? 'Search across phones, customers & sales' : 'Try adjusting your search terms'}
                    </Text>
                  </View>
                }
              />
            </Animated.View>
          )}
        </View>
      ) : (
        // === QUICK ACTION GRID ===
        <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
          <View className="flex-row items-center justify-between px-5 mb-3 mt-1">
            <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              Create New
            </Text>
            <MaterialIcons name="add-circle-outline" size={18} color={isDark ? '#6B7280' : '#9CA3AF'} />
          </View>
          {renderQuickActions()}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
