import { useState } from 'react';
import { View, Text, Pressable, ScrollView, Modal, TextInput } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { useAuth } from '@/context/AuthContext';
import authService from '@/services/auth.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';

export default function PrivacyScreen() {
  const { accessToken } = useAuth();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const handleDeleteAccount = () => {
    if (deleteText !== 'delete') {
      notifyError('Please type "delete" to confirm.', { title: 'Incorrect confirmation' });
      return;
    }
    setShowDeleteModal(false);
    setDeleteText('');
    notifySuccess('Request Sent', 'Account deletion scheduled for 30 days.');
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      notifyError('Both fields are required', { title: 'Validation error' });
      return;
    }
    if (newPassword.length < 6) {
      notifyError('Password must be at least 6 characters', { title: 'Validation error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      notifyError('Passwords do not match', { title: 'Validation error' });
      return;
    }

    setChangingPassword(true);
    try {
      await authService.changePassword(
        { confirmPassword, newPassword },
        { accessToken: accessToken || undefined },
      );
      notifySuccess('Password changed successfully');
      setShowChangePasswordModal(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      notifyError(error, { title: 'Change password failed' });
    } finally {
      setChangingPassword(false);
    }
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
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950 px-6">
      {/* <CommonHeader title="Privacy & Security" description="Data protection and account security" showBackButton /> */}

      <View className="mb-6">
        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 px-1 uppercase">Security</Text>
        <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 shadow-sm border border-gray-100 dark:border-gray-800">
          <Option
            label="Change Password"
            icon="lock"
            color="blue"
            onPress={() => setShowChangePasswordModal(true)}
          />
          <Option
            label="Two-Factor Auth"
            value="Off"
            icon="shield"
            color="green"
            onPress={() => notifyInfo('Info', 'Feature coming soon')}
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
      </View>

      <Modal visible={showChangePasswordModal} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-2">Change Password</Text>
            <Text className="text-gray-600 dark:text-gray-300 mb-4">
              Enter your new password and confirm it.
            </Text>
            <TextInput
              className="bg-gray-100 dark:bg-gray-800 p-4 rounded-xl mb-3 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700"
              placeholder="New password"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TextInput
              className="bg-gray-100 dark:bg-gray-800 p-4 rounded-xl mb-6 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700"
              placeholder="Confirm password"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <Pressable
              disabled={changingPassword}
              onPress={handleChangePassword}
              className="bg-violet-600 p-4 rounded-xl mb-3"
            >
              <Text className="text-white text-center font-bold">
                {changingPassword ? 'Updating...' : 'Update Password'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setShowChangePasswordModal(false);
                setNewPassword('');
                setConfirmPassword('');
              }}
              className="bg-gray-200 dark:bg-gray-800 p-4 rounded-xl"
            >
              <Text className="text-gray-800 dark:text-gray-300 text-center font-bold">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteModal} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6">
            <Text className="text-xl font-bold text-red-600 mb-2">Delete Account?</Text>
            <Text className="text-gray-600 dark:text-gray-300 mb-4">Type "delete" below to confirm this action.</Text>
            <TextInput
              className="bg-gray-100 dark:bg-gray-800 p-4 rounded-xl mb-6 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700"
              placeholder='Type "delete"'
              placeholderTextColor="#9CA3AF"
              onChangeText={setDeleteText}
              value={deleteText}
              autoCapitalize="none"
            />
            <Pressable onPress={handleDeleteAccount} className="bg-red-600 p-4 rounded-xl mb-3">
              <Text className="text-white text-center font-bold">Confirm Deletion</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setShowDeleteModal(false);
                setDeleteText('');
              }}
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
