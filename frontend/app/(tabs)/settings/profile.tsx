import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';

export default function MyProfileScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [storeName, setStoreName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      let active = true;
      setLoading(true);
      usersService
        .get<any>('/users/me', undefined, { accessToken })
        .then(res => {
          if (!active) return;
          const u = res.data?.data?.user ?? res.data?.user ?? res.data?.data ?? res.data;
          setName(u?.name || '');
          setPhone(u?.phoneNumber || '');
          setEmail(u?.email || '');
          setStoreName(u?.store?.name || '');
          setAvatarUrl(u?.profilePicture || '');
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [accessToken]),
  );

  const pickAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        return notifyError('Media library access is required.', { title: 'Permission needed' });
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.85 });
      if (res.canceled || !res.assets.length) return;
      const asset = res.assets[0];
      const mimeType = asset.mimeType || asset.uri.match(/^data:([^;]+);/i)?.[1] || 'image/jpeg';
      setUploading(true);
      const [url] = await uploadFilesToSupabaseStorage(
        [{ fileName: asset.fileName, fileSize: asset.fileSize, localUri: asset.uri, mimeType }],
        {
          accessToken,
          bucket: 'user-profile-media',
          fileNamePrefix: 'profile',
          folder: 'users/profile-pictures',
        },
      );
      if (url) {
        setAvatarUrl(url);
        notifySuccess('Photo updated');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload photo' });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      return notifyError('Full name is required.', { title: 'Validation' });
    }
    try {
      setSaving(true);
      await usersService.patch(
        '/users/me',
        {
          email: email.trim() || undefined,
          name: name.trim(),
          phoneNumber: phone.trim() || undefined,
          ...(avatarUrl ? { profilePicture: avatarUrl } : {}),
        },
        undefined,
        { accessToken },
      );
      notifySuccess('Profile saved');
      router.back();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not update profile.' });
    } finally {
      setSaving(false);
    }
  };

  const roleText = role === 'ADMIN' ? 'Owner' : role === 'STORE_MANAGER' ? 'Manager' : 'Staff';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 pt-3 pb-3">
        <Text onPress={() => router.back()} className="text-[15px] font-bold text-[#5B4BFF]">
          Cancel
        </Text>
        <Text className={`text-[17px] font-extrabold ${M.ink}`}>My profile</Text>
        <Text onPress={saving ? undefined : () => void handleSave()} className="text-[15px] font-bold text-[#5B4BFF]">
          {saving ? 'Saving…' : 'Save'}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {/* Avatar */}
          <View className="mb-6 items-center">
            <Pressable onPress={() => void pickAvatar()} className="relative">
              <View className="h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#EEECFF]">
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={{ height: '100%', width: '100%' }} resizeMode="cover" />
                ) : (
                  <Text className="text-[24px] font-extrabold text-[#5B4BFF]">{M.initials(name || 'User')}</Text>
                )}
              </View>
              <View className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full border-2 border-[#F3F2F8] bg-[#5B4BFF]">
                {uploading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Feather name="camera" size={13} color="#FFFFFF" />
                )}
              </View>
            </Pressable>
            <Text className={`mt-2.5 text-[13px] font-medium ${M.muted}`}>
              {roleText}
              {storeName ? ` · ${storeName}` : ''}
            </Text>
          </View>

          {/* Fields */}
          <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>Full name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#9CA3AF"
            style={[M.soft, { minWidth: 0 }]}
            className={`mb-4 h-12 rounded-[18px] bg-white px-4 text-[15px] font-medium dark:bg-gray-900 ${M.ink}`}
          />

          <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>Mobile</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="9876543210"
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
            style={[M.soft, { minWidth: 0 }]}
            className={`mb-4 h-12 rounded-[18px] bg-white px-4 text-[15px] font-medium dark:bg-gray-900 ${M.ink}`}
          />

          <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="name@talktime.in"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            keyboardType="email-address"
            style={[M.soft, { minWidth: 0 }]}
            className={`mb-5 h-12 rounded-[18px] bg-white px-4 text-[15px] font-medium dark:bg-gray-900 ${M.ink}`}
          />

          <View style={M.soft} className="overflow-hidden rounded-[22px] bg-white dark:bg-gray-900">
            <M.MoreMenuRow
              isFirst
              icon="globe"
              title="App language"
              subtitle="English"
              onPress={() => notifyInfo('English is currently active.')}
            />
            <M.MoreMenuRow
              icon="lock"
              iconBg="bg-[#F3F2F8] dark:bg-gray-800"
              iconColor={isDark ? '#FFFFFF' : '#15121F'}
              title="Change password"
              onPress={() => router.push('/auth/forgot-password' as any)}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
