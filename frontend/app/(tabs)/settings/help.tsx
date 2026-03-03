import { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  LayoutAnimation,
  Platform,
  UIManager,
  Linking,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonHeader } from '@/components/common/CommonHeader';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type FAQCategory = 'All' | 'Account' | 'Sales' | 'Inventory' | 'Security' | 'Roles';

const FAQ_DATA: { id: number; question: string; answer: string; category: FAQCategory }[] = [
  // Account
  {
    id: 1,
    category: 'Account',
    question: 'How do I reset my password?',
    answer:
      "Go to Settings → Privacy & Security and tap 'Change Password'. Enter your new password and confirm it, then submit.",
  },
  {
    id: 2,
    category: 'Account',
    question: 'How do I update my profile information?',
    answer:
      "Navigate to Settings → Profile. You can edit your name, phone number, and profile photo. Tap 'Save Changes' when done.",
  },
  {
    id: 3,
    category: 'Account',
    question: 'Why is my account inactive or locked?',
    answer:
      'Accounts can be deactivated by an Admin. If you cannot log in, contact your Store Manager or Admin to reactivate your account.',
  },
  // Sales
  {
    id: 4,
    category: 'Sales',
    question: 'How do I record a new sale?',
    answer:
      "Go to the Sales tab and tap 'Add New Sale'. Select the inventory type (New Phone, Old Phone, or Other), choose the customer, set the quantity and payment method, then submit.",
  },
  {
    id: 5,
    category: 'Sales',
    question: 'Can I edit or cancel a sale after it is recorded?',
    answer:
      "Yes. Open the sale from the Sales list, tap the edit icon, and update the details. To cancel, change the status to 'Cancelled'. Note: permanent deletion requires Admin access.",
  },
  {
    id: 6,
    category: 'Sales',
    question: 'How do I apply a discount to a sale?',
    answer:
      "While creating or editing a sale, tap 'Select Discount'. You can choose from pre-approved discounts. If the required discount isn't listed, submit a Discount Request for Admin approval.",
  },
  {
    id: 7,
    category: 'Sales',
    question: 'Where can I see today\'s sales?',
    answer:
      "The Sales tab shows today's sales by default. Use the date filter to view sales from any date range. You can also filter by inventory type, payment method, or status.",
  },
  {
    id: 8,
    category: 'Sales',
    question: 'How do I add or manage customers?',
    answer:
      "Go to Sales → Customers. Tap 'Add Customer' to register a new customer with their name, phone, email, and address. You can search and edit existing customers from the same screen.",
  },
  // Inventory
  {
    id: 9,
    category: 'Inventory',
    question: 'How do I add a new phone to inventory?',
    answer:
      "Go to the New Phones tab and tap 'Add New Phone'. Enter the brand, model, variant details (storage, RAM, color), and pricing. You can also add phone specifications and photos.",
  },
  {
    id: 10,
    category: 'Inventory',
    question: 'How do I list an old (used) phone for sale?',
    answer:
      "Navigate to Old Phones and tap 'Add Old Phone'. Enter the IMEI, condition, brand, model, and pricing. The phone will be listed as available inventory once submitted.",
  },
  {
    id: 11,
    category: 'Inventory',
    question: 'What is Other Inventory?',
    answer:
      'Other Inventory covers accessories and non-phone items such as cases, chargers, earphones, and screen protectors. You can add and sell these from the Other Inventory section.',
  },
  // Roles
  {
    id: 12,
    category: 'Roles',
    question: "Why can't I see the Users or Admin sections?",
    answer:
      "Access to Users and Admin features is role-based. Only Admins and Store Managers can view and manage users. Employees have access limited to sales and inventory operations.",
  },
  {
    id: 13,
    category: 'Roles',
    question: 'What is the difference between roles in TalkTime?',
    answer:
      'There are three roles:\n• Admin — full access including user management, reports, and settings.\n• Store Manager — can manage sales, inventory, customers, and employees in their store.\n• Employee — can record sales and manage inventory but cannot manage users or view admin reports.',
  },
  // Security
  {
    id: 14,
    category: 'Security',
    question: 'Is my data secure on TalkTime?',
    answer:
      'Yes. All data is encrypted in transit (HTTPS/TLS) and at rest. Authentication uses short-lived JWT access tokens and refresh tokens. We never share your personal data with third parties.',
  },
  {
    id: 15,
    category: 'Security',
    question: 'What should I do if I suspect unauthorized access?',
    answer:
      'Immediately go to Settings → Privacy & Security and change your password. Then contact your Admin to review recent activity. Our audit log records all logins and key actions.',
  },
];

const CATEGORIES: FAQCategory[] = ['All', 'Account', 'Sales', 'Inventory', 'Roles', 'Security'];

export default function HelpScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<FAQCategory>('All');

  const toggleExpand = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const filteredData = FAQ_DATA.filter(item => {
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q || item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* <CommonHeader title="Help Center" description="FAQs and support" showBackButton /> */}
        {/* Hero banner */}
        <View className="bg-white dark:bg-gray-800 px-6 pt-8 pb-4">
          {/* Search */}
          <View className="bg-white border border-gray-800 dark:bg-gray-800 dark:border-gray-400 flex-row items-center px-4 py-1 rounded-2xl shadow">
            <FontAwesome name="search" size={14} color="#9CA3AF" />
            <TextInput
              className="flex-1 ml-3 text-base text-gray-900 dark:text-white"
              placeholder="Search FAQs…"
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={text => {
                setSearchQuery(text);
                setExpandedId(null);
              }}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')}>
                <FontAwesome name="times-circle" size={14} color="#9CA3AF" />
              </Pressable>
            )}
          </View>
        </View>

        {/* Category pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-4 mb-2"
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {CATEGORIES.map(cat => (
            <Pressable
              key={cat}
              onPress={() => { setActiveCategory(cat); setExpandedId(null); }}
              className={`px-4 py-1.5 rounded-full border ${
                activeCategory === cat
                  ? 'bg-violet-600 border-violet-600'
                  : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  activeCategory === cat ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                }`}
              >
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* FAQ List */}
        <View className="px-4 mt-4">
          <Text className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
            {filteredData.length} {filteredData.length === 1 ? 'Result' : 'Results'}
          </Text>

          {filteredData.length === 0 ? (
            <View className="items-center py-16">
              <FontAwesome name="question-circle-o" size={40} color="#D1D5DB" />
              <Text className="text-gray-400 dark:text-gray-500 mt-4 text-base text-center">
                No results for "{searchQuery}"
              </Text>
              <Text className="text-gray-400 dark:text-gray-500 text-sm text-center mt-1">
                Try a different keyword or browse by category
              </Text>
            </View>
          ) : (
            filteredData.map(item => (
              <View
                key={item.id}
                className="bg-white dark:bg-gray-900 mb-3 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm"
              >
                <Pressable
                  onPress={() => toggleExpand(item.id)}
                  className="px-4 py-4 flex-row justify-between items-center"
                  android_ripple={{ color: '#f3f4f6' }}
                >
                  <View className="flex-1 pr-3">
                    <Text className="text-[11px] font-semibold text-violet-500 uppercase tracking-wide mb-1">
                      {item.category}
                    </Text>
                    <Text className="text-base font-semibold text-gray-900 dark:text-white leading-snug">
                      {item.question}
                    </Text>
                  </View>
                  <View
                    className={`w-7 h-7 rounded-full items-center justify-center ${
                      expandedId === item.id
                        ? 'bg-violet-600'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    <FontAwesome
                      name={expandedId === item.id ? 'minus' : 'plus'}
                      size={11}
                      color={expandedId === item.id ? '#fff' : '#9CA3AF'}
                    />
                  </View>
                </Pressable>
                {expandedId === item.id && (
                  <View className="px-4 pb-4 pt-1 bg-gray-50 dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
                    <Text className="text-gray-600 dark:text-gray-300 leading-6 text-sm">{item.answer}</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Contact section */}
        <View className="mx-4 mt-6">
          <Text className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
            Still need help?
          </Text>
          <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
            {/* Email Us */}
            <Pressable
              onPress={() => Linking.openURL('mailto:support@theonebranding.com')}
              android_ripple={{ color: '#f3f4f6' }}
              className="flex-row items-center px-5 py-4 border-b border-gray-100 dark:border-gray-800 active:bg-gray-50 dark:active:bg-gray-800"
            >
              <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/40 items-center justify-center mr-4">
                <FontAwesome name="envelope-o" size={18} color="#7C3AED" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900 dark:text-white">Email Us</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">support@theonebranding.com</Text>
              </View>
              <FontAwesome name="chevron-right" size={12} color="#9CA3AF" />
            </Pressable>

            {/* Contact Us / Call */}
            <Pressable
              onPress={() => Linking.openURL('tel:+911234567890')}
              android_ripple={{ color: '#f3f4f6' }}
              className="flex-row items-center px-5 py-4 active:bg-gray-50 dark:active:bg-gray-800"
            >
              <View className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 items-center justify-center mr-4">
                <FontAwesome name="phone" size={18} color="#059669" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900 dark:text-white">Contact Us</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Mon – Sat, 9 AM – 6 PM IST</Text>
              </View>
              <FontAwesome name="chevron-right" size={12} color="#9CA3AF" />
            </Pressable>
          </View>

          <Text className="text-center text-xs text-gray-400 dark:text-gray-600 mt-4">
            We typically respond within 24 hours.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
