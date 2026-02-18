import { useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, Modal, TextInput } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Toast from 'react-native-toast-message';

export default function PrivacyScreen() {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [password, setPassword] = useState('');

  const handleDeleteAccount = () => {
    // Mock API call
    if (password !== 'delete') {
      Toast.show({ type: 'error', text1: 'Incorrect confirmation', text2: 'Please type "delete" to confirm.' });
      return;
    }
    setShowDeleteModal(false);
    Toast.show({ type: 'success', text1: 'Request Sent', text2: 'Account deletion scheduled for 30 days.' });
  };

  const Option = ({ label, value, icon, color = 'gray', onPress }: any) => (
    <Pressable
      onPress={onPress}
      className="flex-row items-center justify-between py-4 border-b border-gray-100 dark:border-gray-800 last:border-0"
    >
      <View className="flex-row items-center">
        <View className={`w-8 h-8 rounded-lg bg-${color}-100 dark:bg-${color}-900/30 items-center justify-center mr-3`}>
          <FontAwesome name={icon} size={14} color="#374151" />
        </View>
        <Text className="text-base font-medium text-gray-900 dark:text-white">{label}</Text>
      </View>
      <View className="flex-row items-center">
        {value && <Text className="text-gray-500 text-sm mr-2">{value}</Text>}
        <FontAwesome name="chevron-right" size={12} color="#9CA3AF" />
      </View>
    </Pressable>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950 px-6 pt-6">
      <View className="mb-6">
        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 px-1 uppercase">Security</Text>
        <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 shadow-sm border border-gray-100 dark:border-gray-800">
          <Option
            label="Change Password"
            icon="lock"
            color="blue"
            onPress={() => Toast.show({ text1: 'Info', text2: 'Feature coming soon' })}
          />
          <Option
            label="Two-Factor Auth"
            value="Off"
            icon="shield"
            color="green"
            onPress={() => Toast.show({ text1: 'Info', text2: 'Feature coming soon' })}
          />
          <Option label="Active Sessions" value="1 Device" icon="desktop" color="purple" />
        </View>
      </View>

      <View>
        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 px-1 uppercase">Danger Zone</Text>
        <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 shadow-sm border border-red-100 dark:border-red-900/30">
          <Pressable onPress={() => setShowDeleteModal(true)} className="py-4 flex-row justify-between items-center">
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 items-center justify-center mr-3">
                <FontAwesome name="trash" size={14} color="#EF4444" />
              </View>
              <Text className="text-red-600 dark:text-red-400 text-base font-semibold">Delete Account</Text>
            </View>
          </Pressable>
        </View>
        <Text className="text-xs text-gray-400 mt-2 px-2 leading-4">
          Permanently remove your account and all associated data. This action cannot be undone.
        </Text>
      </View>

      {/* Delete Modal */}
      <Modal visible={showDeleteModal} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6">
            <Text className="text-xl font-bold text-red-600 mb-2">Delete Account?</Text>
            <Text className="text-gray-600 dark:text-gray-300 mb-4">Type "delete" below to confirm this action.</Text>
            <TextInput
              className="bg-gray-100 dark:bg-gray-800 p-4 rounded-xl mb-6 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700"
              placeholder='Type "delete"'
              placeholderTextColor="#9CA3AF"
              onChangeText={setPassword}
              autoCapitalize="none"
            />
            <Pressable onPress={handleDeleteAccount} className="bg-red-600 p-4 rounded-xl mb-3">
              <Text className="text-white text-center font-bold">Confirm Deletion</Text>
            </Pressable>
            <Pressable
              onPress={() => setShowDeleteModal(false)}
              className="bg-gray-200 dark:bg-gray-800 p-4 rounded-xl"
            >
              <Text className="text-gray-800 dark:text-gray-300 text-center font-bold">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
