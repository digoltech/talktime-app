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

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FAQ_DATA = [
  {
    id: 1,
    question: 'How do I reset my password?',
    answer:
      "Go to Settings > Privacy & Security. Click on 'Change Password' and follow the email instructions sent to your inbox.",
  },
  {
    id: 2,
    question: 'Can I manage multiple stores?',
    answer:
      'Currently, each account is tied to a single store location. Please contact your administrator to request a transfer or additional access.',
  },
  {
    id: 3,
    question: 'How do I add a new inventory item?',
    answer:
      "Navigate to the 'New Phones' tab and tap the '+' button. Scan the IMEI or enter details manually to add stock.",
  },
  {
    id: 4,
    question: 'Is my data secure?',
    answer:
      'Yes. We use industry-standard encryption for all data in transit and at rest. Your personal information is never shared with third parties.',
  },
  {
    id: 5,
    question: "Why can't I see the 'Users' tab?",
    answer:
      "The 'Users' tab is restricted to Admins and Store Managers. If you believe you should have access, please contact your Admin.",
  },
];

export default function HelpScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const toggleExpand = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const filteredData = FAQ_DATA.filter(
    item =>
      item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.answer.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleContactSupport = (method: 'email' | 'phone') => {
    if (method === 'email') Linking.openURL('mailto:support@theonebranding.com');
    if (method === 'phone') Linking.openURL('tel:+1234567890');
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
        {/* Search Bar */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">How can we help?</Text>
          <View className="bg-white dark:bg-gray-900 flex-row items-center px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm">
            <FontAwesome name="search" size={16} color="#9CA3AF" />
            <TextInput
              className="flex-1 ml-3 text-base text-gray-900 dark:text-white"
              placeholder="Search for answers..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {/* Contact Options */}
        <View className="flex-row gap-4 mb-8">
          <Pressable
            onPress={() => handleContactSupport('email')}
            className="flex-1 bg-purple-600 p-4 rounded-xl items-center shadow-sm active:bg-purple-700"
          >
            <FontAwesome name="envelope-o" size={20} color="white" />
            <Text className="text-white font-bold mt-2">Email Us</Text>
          </Pressable>
          <Pressable
            onPress={() => handleContactSupport('phone')}
            className="flex-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 rounded-xl items-center shadow-sm active:bg-gray-50 dark:active:bg-gray-800"
          >
            <FontAwesome name="phone" size={20} color="#8B5CF6" />
            <Text className="text-gray-900 dark:text-white font-bold mt-2">Call Us</Text>
          </Pressable>
        </View>

        {/* FAQ List */}
        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 px-1 uppercase tracking-wider">
          Frequently Asked Questions
        </Text>

        <View className="mb-10">
          {filteredData.map(item => (
            <View
              key={item.id}
              className="bg-white dark:bg-gray-900 mb-3 rounded-xl overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm"
            >
              <Pressable onPress={() => toggleExpand(item.id)} className="p-4 flex-row justify-between items-center">
                <Text className="text-base font-semibold text-gray-900 dark:text-white flex-1 pr-4">
                  {item.question}
                </Text>
                <FontAwesome name={expandedId === item.id ? 'minus' : 'plus'} size={12} color="#9CA3AF" />
              </Pressable>
              {expandedId === item.id && (
                <View className="px-4 pb-4 bg-gray-50 dark:bg-gray-800/50">
                  <Text className="text-gray-600 dark:text-gray-300 leading-5">{item.answer}</Text>
                </View>
              )}
            </View>
          ))}
          {filteredData.length === 0 && (
            <View className="items-center py-8">
              <Text className="text-gray-400">No results found for "{searchQuery}"</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
