import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { CommonHeader } from '@/components/common/CommonHeader';

const SECTIONS = [
  {
    icon: 'database' as const,
    iconColor: '#3B82F6',
    title: 'Information We Collect',
    body: 'We collect the information you provide when registering an account, including your name, email address, phone number, and role within the organization. During normal use, we also collect sales records, inventory actions, and audit logs tied to your account.',
  },
  {
    icon: 'cogs' as const,
    iconColor: '#8B5CF6',
    title: 'How We Use Your Information',
    body: 'Your data is used to operate the TalkTime platform — including processing sales, managing inventory, and generating reports for authorized personnel. We do not sell, rent, or trade your personal information with third parties.',
  },
  {
    icon: 'shield' as const,
    iconColor: '#10B981',
    title: 'Data Security',
    body: 'All data transmitted between the app and our servers is encrypted using HTTPS/TLS. Passwords are hashed before storage. Access tokens are short-lived and refresh tokens are stored securely. We maintain audit logs of all significant actions.',
  },
  {
    icon: 'users' as const,
    iconColor: '#F59E0B',
    title: 'Who Can See Your Data',
    body: 'Admins can view all records across all stores. Store Managers can access records within their assigned store. Employees can only view the data necessary to perform their role. No external parties have access to your personal data.',
  },
  {
    icon: 'clock-o' as const,
    iconColor: '#6366F1',
    title: 'Data Retention',
    body: 'We retain your account data for as long as your account is active or as required for legitimate business purposes. Sales records and audit logs are retained for a minimum of 3 years to comply with business and regulatory requirements.',
  },
  {
    icon: 'mobile' as const,
    iconColor: '#EC4899',
    title: 'Device & App Permissions',
    body: 'TalkTime may request access to your camera (for scanning), storage (for photos), and notifications (for alerts). These permissions are used solely within the app and are not shared externally. You can revoke permissions at any time through device settings.',
  },
  {
    icon: 'refresh' as const,
    iconColor: '#0EA5E9',
    title: 'Changes to This Policy',
    body: 'We may update this Privacy Policy periodically. Significant changes will be communicated via in-app notification or email. Continued use of TalkTime after changes are posted constitutes your acceptance of the updated policy.',
  },
  {
    icon: 'envelope-o' as const,
    iconColor: '#7C3AED',
    title: 'Contact Us',
    body: 'If you have any questions or concerns about this Privacy Policy or how your data is handled, please contact us at support@theonebranding.com.',
  },
];

export default function PrivacyPolicyScreen() {
  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* <CommonHeader title="Privacy Policy" description="How we collect and use your data" showBackButton /> */}
        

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
