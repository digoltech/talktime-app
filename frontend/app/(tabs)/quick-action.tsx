import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  ActivityIndicator,
  FlatList,
  Image,
  TouchableOpacity,
  Keyboard,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import debounce from 'lodash/debounce';

import { useAuth } from '@/context/AuthContext';
import api from '@/api/api';

// --- Types ---
type SearchCategory = 'all' | 'newPhone' | 'oldPhone' | 'customer' | 'employee' | 'sale';

interface SearchResult {
  id: string | number;
  title: string;
  subtitle: string;
  type: string;
  image?: string;
  status?: string;
}

export default function QuickAction() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { role, accessToken } = useAuth();
  const inputRef = useRef<TextInput>(null);

  // --- State ---
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  // --- Animation ---
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const searchBarScale = useRef(new Animated.Value(1)).current;

  // --- Configuration ---
  const quickActions = [
    {
      key: 'newPhone',
      title: 'New Phone',
      subtitle: 'Add Inventory',
      icon: 'smartphone',
      color: 'bg-blue-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/newPhone',
    },
    {
      key: 'oldPhone',
      title: 'Old Phone',
      subtitle: 'Trade-In / Used',
      icon: 'phonelink-erase',
      color: 'bg-purple-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/oldPhone/AddOldPhone',
    },
    {
      key: 'sale',
      title: 'New Sale',
      subtitle: 'Checkout',
      icon: 'point-of-sale',
      color: 'bg-emerald-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/sales/add',
    },
    {
      key: 'lead',
      title: 'New Lead',
      subtitle: 'Add Lead',
      icon: 'person-add-alt',
      color: 'bg-yellow-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
      route: '/(tabs)/sales/leads/AddLead',
    },
    // {
    //   key: 'customer',
    //   title: 'Customer',
    //   subtitle: 'Add Customer',
    //   icon: 'person-add',
    //   color: 'bg-orange-500',
    //   iconLib: MaterialIcons,
    //   roles: ['ADMIN', 'STORE_MANAGER', 'EMPLOYEE'],
    //   route: '/(tabs)/sales/customers/AddCustomer',
    // },
    {
      key: 'employee',
      title: 'Employee',
      subtitle: 'Onboard Staff',
      icon: 'badge',
      color: 'bg-rose-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN'],
      route: '/(tabs)/users/AddUser',
    },
    {
      key: 'store',
      title: 'New Store',
      subtitle: 'Expand Branch',
      icon: 'store',
      color: 'bg-indigo-500',
      iconLib: MaterialIcons,
      roles: ['ADMIN'],
      route: '/(tabs)/stores/AddStore',
    },
  ];

  const searchCategories: { id: SearchCategory; label: string; icon: any }[] = [
    { id: 'all', label: 'All', icon: 'apps' },
    { id: 'newPhone', label: 'New Phones', icon: 'phone-iphone' },
    { id: 'oldPhone', label: 'Old Phones', icon: 'smartphone' },
    { id: 'customer', label: 'Customers', icon: 'people' },
    { id: 'sale', label: 'Sales', icon: 'receipt' },
    { id: 'employee', label: 'Employees', icon: 'badge' },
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

      const mapItem = (item: any, type: string) => ({
        id: item.id,
        title: type.includes('Phone') ? `${item.brand} ${item.model}` : item.name || `Invoice #${item.invoiceNumber}`,
        subtitle: type.includes('Phone')
          ? `IMEI: ${item.imei} • ${item.storage} • ${item.color}`
          : item.email || item.phone || `₹${item.finalAmount}`,
        type: type,
        image: item.image || item.images?.[0],
        status: item.status,
      });

      const promises = [];

      if (category === 'all' || category === 'newPhone') {
        promises.push(
          api
            .get(`/newPhones?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res => (res.data.newPhones || []).map((i: any) => mapItem(i, 'New Phone')))
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'oldPhone') {
        promises.push(
          api
            .get(`/oldPhones?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res => (res.data.oldPhones || []).map((i: any) => mapItem(i, 'Old Phone')))
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'customer') {
        promises.push(
          api
            .get(`/customers?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res => (res.data.customers || []).map((i: any) => mapItem(i, 'Customer')))
            .catch(() => []),
        );
      }
      if (category === 'all' || category === 'sale') {
        promises.push(
          api
            .get(`/sales?search=${encodeURIComponent(cleanSearchTerm)}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .then(res => (res.data.sales || []).map((i: any) => mapItem(i, 'Sale')))
            .catch(() => []),
        );
      }

      const responses = await Promise.all(promises);
      combinedResults = responses.flat();
      setResults(combinedResults);

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } catch (error) {
      console.error('Search failed', error);
    } finally {
      setLoading(false);
    }
  };

  const debouncedSearch = useCallback(
    debounce((text: string, cat: SearchCategory) => performSearch(text, cat), 500),
    [],
  );

  useEffect(() => {
    if (isSearching && query.length > 0) {
      debouncedSearch(query, activeCategory);
    } else {
      setResults([]);
    }
  }, [query, activeCategory, isSearching]);

  // --- Handlers ---
  const handleFocus = () => {
    setIsSearching(true);
    Animated.spring(searchBarScale, {
      toValue: 1.02,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const handleCancelSearch = () => {
    setIsSearching(false);
    setQuery('');
    setResults([]);
    setActiveCategory('all');
    Keyboard.dismiss();
    Animated.spring(searchBarScale, {
      toValue: 1,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const handleResultPress = (item: SearchResult) => {
    if (item.type === 'New Phone') router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${item.id}`);
    if (item.type === 'Old Phone') router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${item.id}`);
    if (item.type === 'Customer') router.push(`/(tabs)/sales/customers/CustomerProfile?id=${item.id}`);
    if (item.type === 'Sale') router.push(`/(tabs)/sales/SaleProfile?id=${item.id}`);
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
      default:
        return 'search';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'New Phone':
        return { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400', icon: '#3B82F6' };
      case 'Old Phone':
        return { bg: 'bg-purple-500/10', text: 'text-purple-600 dark:text-purple-400', icon: '#A855F7' };
      case 'Customer':
        return { bg: 'bg-orange-500/10', text: 'text-orange-600 dark:text-orange-400', icon: '#F97316' };
      case 'Sale':
        return { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', icon: '#10B981' };
      default:
        return { bg: 'bg-gray-500/10', text: 'text-gray-600', icon: '#6B7280' };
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
              value={query}
              onChangeText={setQuery}
              onFocus={handleFocus}
              returnKeyType="search"
              autoCapitalize="none"
            />

            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={10} className="mr-2">
                <MaterialIcons name="close" size={20} color="#9CA3AF" />
              </Pressable>
            )}

            {isSearching && (
              <Pressable onPress={handleCancelSearch} hitSlop={10} className="ml-1 px-2 py-1">
                <Text className="text-[11px] font-extrabold text-purple-600 dark:text-purple-400 tracking-wider">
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
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color="#A855F7" />
              <Text className="text-gray-400 mt-4 text-sm font-medium">Searching...</Text>
            </View>
          ) : (
            <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
              <FlatList
                data={results}
                keyExtractor={(item, idx) => `${item.type}-${item.id}-${idx}`}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100, paddingTop: 4 }}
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
                        <Text className="text-xs text-gray-500 dark:text-gray-400 font-medium" numberOfLines={1}>
                          {item.subtitle}
                        </Text>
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
                      {query.length < 2 ? 'Start typing to search' : 'No results found'}
                    </Text>
                    <Text className="text-gray-400 text-sm">
                      {query.length < 2 ? 'Search across phones, customers & sales' : 'Try adjusting your search terms'}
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
