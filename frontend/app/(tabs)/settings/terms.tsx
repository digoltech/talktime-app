import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { CommonHeader } from '@/components/common/CommonHeader';

const SECTIONS = [
  {
    icon: 'check-circle' as const,
    iconColor: '#10B981',
    title: 'Acceptance of Terms',
    body: 'By accessing or using the TalkTime mobile application, you agree to be bound by these Terms & Conditions. If you do not agree with any part of these terms, you must not use the application. Continued use of the app after changes are posted constitutes acceptance of the updated terms.',
  },
  {
    icon: 'user-circle-o' as const,
    iconColor: '#3B82F6',
    title: 'Account Eligibility & Responsibility',
    body: 'TalkTime is intended for authorized employees, store managers, and administrators of registered organizations. You are responsible for maintaining the confidentiality of your login credentials. Any activity conducted under your account is your sole responsibility. Sharing credentials with unauthorized individuals is strictly prohibited.',
  },
  {
    icon: 'building' as const,
    iconColor: '#8B5CF6',
    title: 'Authorized Use',
    body: 'TalkTime is provided exclusively for legitimate business operations including sales recording, inventory management, and customer relationship management. Use of the platform for any unlawful, fraudulent, or unauthorized purpose is strictly prohibited and may result in immediate account suspension.',
  },
  {
    icon: 'bar-chart' as const,
    iconColor: '#F59E0B',
    title: 'Data Accuracy',
    body: 'Users are responsible for the accuracy of data they enter into TalkTime, including sale records, inventory details, and customer information. Deliberate entry of false or misleading data is a violation of these terms and may result in disciplinary action.',
  },
  {
    icon: 'lock' as const,
    iconColor: '#EF4444',
    title: 'Intellectual Property',
    body: 'All content, features, design elements, and functionality within TalkTime — including but not limited to logos, icons, and software — are the exclusive property of The One Branding and are protected by applicable intellectual property laws. You may not copy, reproduce, or distribute any part of the app without prior written consent.',
  },
  {
    icon: 'ban' as const,
    iconColor: '#F97316',
    title: 'Prohibited Activities',
    body: 'You agree not to:\n• Reverse engineer, decompile, or disassemble any part of the app\n• Attempt to gain unauthorized access to other accounts or systems\n• Use automated tools to scrape, crawl, or extract data\n• Upload malicious code, viruses, or harmful content\n• Interfere with the normal operation of the platform',
  },
  {
    icon: 'exclamation-triangle' as const,
    iconColor: '#DC2626',
    title: 'Limitation of Liability',
    body: "TalkTime and The One Branding shall not be liable for any indirect, incidental, or consequential damages arising from the use or inability to use the platform, including loss of data or business interruption. The platform is provided 'as is' without warranties of any kind, express or implied.",
  },
  {
    icon: 'power-off' as const,
    iconColor: '#6B7280',
    title: 'Suspension & Termination',
    body: 'We reserve the right to suspend or terminate any account that violates these Terms & Conditions, is involved in fraudulent activity, or is deemed to be a security risk — with or without prior notice. Upon termination, your access to the application will be revoked immediately.',
  },
  {
    icon: 'refresh' as const,
    iconColor: '#0EA5E9',
    title: 'Changes to Terms',
    body: 'The One Branding reserves the right to modify these Terms & Conditions at any time. Material changes will be communicated via in-app notification. Your continued use of TalkTime after such notification constitutes acceptance of the revised terms.',
  },
  {
    icon: 'gavel' as const,
    iconColor: '#7C3AED',
    title: 'Governing Law',
    body: 'These Terms & Conditions are governed by the laws of India. Any disputes arising from the use of TalkTime shall be subject to the exclusive jurisdiction of the courts located in India.',
  },
  {
    icon: 'envelope-o' as const,
    iconColor: '#10B981',
    title: 'Contact',
    body: 'For any questions or concerns regarding these Terms & Conditions, please contact us at support@theonebranding.com.',
  },
];

export default function TermsScreen() {
  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* <CommonHeader title="Terms & Conditions" description="Rules for using TalkTime" showBackButton /> */}
        {/* Banner */}

        {/* Sections */}
        <View className="px-4 mt-6 gap-4">
          {SECTIONS.map((section, index) => (
            <View
              key={index}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden"
            >
              <View className="flex-row items-center px-5 pt-4 pb-3">
                <View
                  className="w-9 h-9 rounded-full items-center justify-center mr-3"
                  style={{ backgroundColor: section.iconColor + '18' }}
                >
                  <FontAwesome name={section.icon} size={16} color={section.iconColor} />
                </View>
                <Text className="text-base font-bold text-gray-900 dark:text-white flex-1">
                  {section.title}
                </Text>
              </View>
              <View className="px-5 pb-4 border-t border-gray-50 dark:border-gray-800">
                <Text className="text-sm text-gray-600 dark:text-gray-300 leading-6 mt-2">
                  {section.body}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <Text className="text-center text-xs text-gray-400 dark:text-gray-600 mt-6 px-6">
          © 2026 The One Branding. All rights reserved.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
