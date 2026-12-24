import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import * as ImagePicker from 'expo-image-picker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';

import api from '@/services/users.service';
import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { formatUploadProgress, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';
const Field = ({
  hint,
  isDark,
  keyboardType = 'default',
  label,
  maxLength,
  onChangeText,
  placeholder,
  value,
}: {
  isDark: boolean;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: any;
  hint?: string;
  maxLength?: number;
}) => (
  <View className="mb-4">
    <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wide">{label}</Text>
    <TextInput
      className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-base text-gray-900 dark:text-white"
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || label}
      placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
      keyboardType={keyboardType}
      maxLength={maxLength}
    />
    {hint && <Text className="text-xs text-gray-400 dark:text-gray-500 mt-1 ml-1">{hint}</Text>}
  </View>
);
const ReadOnlyField = ({ icon, label, value }: { label: string; value: string; icon: string }) => (
  <View className="flex-row items-center py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
    <View className="w-8 items-center mr-3">
      <FontAwesome name={icon as any} size={15} color="#9CA3AF" />
    </View>
    <View className="flex-1">
      <Text className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-0.5">{label}</Text>
      <Text className="text-base font-medium text-gray-700 dark:text-gray-300">{value || '—'}</Text>
    </View>
    <View className="bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
      <Text className="text-[10px] text-gray-400 font-medium">Read-only</Text>
    </View>
  </View>
);

interface ProfileData {
  id: number;
  name: string;
  role: string;
  email: string;
  phoneNumber: string;
  city: string | null;
  state: string | null;
  address: string | null;
  pinCode: string | null;
  dateOfBirth: string | null;
  profilePicture: string | null;
  store: { id: number; name: string } | null;
}

interface EditableFields {
  name: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
  dateOfBirth: string;
  profilePicture: string; // URL or base64 data URI
}

// Derive initials avatar from name
const getInitials = (name: string) => {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

const BG_COLORS = ['#7C3AED', '#2563EB', '#059669', '#D97706', '#DC2626'];
const pickColor = (name: string) => BG_COLORS[(name.charCodeAt(0) || 0) % BG_COLORS.length];

export default function EditProfileScreen() {
  const { accessToken } = useAuth();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [form, setForm] = useState<EditableFields>({
    address: '',
    city: '',
    dateOfBirth: '',
    name: '',
    pinCode: '',
    profilePicture: '',
    state: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // ─── Fetch profile ────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/users/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const u: ProfileData = res.data.user;
        setProfile(u);
        setForm({
          address: u.address || '',
          city: u.city || '',
          dateOfBirth: u.dateOfBirth ? u.dateOfBirth.split('T')[0] : '',
          name: u.name || '',
          pinCode: u.pinCode || '',
          profilePicture: u.profilePicture || '',
          state: u.state || '',
        });
      } catch (err: any) {
        notifyError(err, { fallbackMessage: 'Failed to load profile', title: 'Error' });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [accessToken]);

  // ─── Image picker ─────────────────────────────────────────────────────────
  const pickImage = async () => {
    setPickingImage(true);
    setUploadProgress(0);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        notifyError('Camera roll access is required.', { title: 'Permission Denied' });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        mediaTypes: ['images'] as ImagePicker.MediaType[],
        quality: 0.6,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'user-profile-media',
          fileName: asset.fileName,
          fileNamePrefix: 'profile',
          fileSize: asset.fileSize,
          folder: 'users/profile-pictures',
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setForm(prev => ({ ...prev, profilePicture: uploaded.publicUrl }));
        notifySuccess('Profile photo uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload image' });
    } finally {
      setPickingImage(false);
      setUploadProgress(null);
    }
  };

  const removePhoto = () => setForm(prev => ({ ...prev, profilePicture: '' }));

  // ─── Save ─────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.name.trim()) {
      notifyError('Name is required.', { title: 'Validation' });
      return;
    }
    if (form.pinCode && !/^\d{6}$/.test(form.pinCode)) {
      notifyError('Pin code must be 6 digits.', { title: 'Validation' });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string | undefined> = {
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        name: form.name.trim(),
        pinCode: form.pinCode.trim() || undefined,
        profilePicture: form.profilePicture || undefined,
        state: form.state.trim() || undefined,
      };

      // Convert YYYY-MM-DD → ISO datetime
      if (form.dateOfBirth) {
        payload.dateOfBirth = new Date(form.dateOfBirth).toISOString();
      }

      await api.patch('/users/me', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      notifySuccess('Profile Updated', 'Your changes have been saved.');
      router.back();
    } catch (err: any) {
      notifyError(err, { title: 'Update Failed' });
    } finally {
      setSaving(false);
    }
  };

  // ─── UI helpers ───────────────────────────────────────────────────────────

  // ─── Loading state ────────────────────────────────────────────────────────
  if (loading) return <DetailSkeleton />;

  const avatarBg = pickColor(form.name || profile?.name || 'U');
  const initials = getInitials(form.name || profile?.name || 'U');
  const hasPhoto = !!form.profilePicture;

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-gray-50 dark:bg-gray-950">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
          {/* <CommonHeader title="Edit Profile" description="Update your account details" showBackButton /> */}
          {/* ── Avatar section ─────────────────────────────────── */}
          <View className="items-center pt-8 pb-6 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
            <View className="relative">
              {hasPhoto ? (
                <Image
                  source={{ uri: form.profilePicture }}
                  className="w-28 h-28 rounded-full border-4 border-white dark:border-gray-800"
                  style={{ backgroundColor: avatarBg }}
                />
              ) : (
                <View
                  className="w-28 h-28 rounded-full border-4 border-white dark:border-gray-800 items-center justify-center"
                  style={{ backgroundColor: avatarBg }}
                >
                  <Text style={{ color: '#fff', fontSize: 40, fontWeight: '700' }}>{initials}</Text>
                </View>
              )}

              {/* Camera button */}
              <Pressable
                onPress={pickImage}
                disabled={pickingImage}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-violet-600 items-center justify-center border-2 border-white dark:border-gray-900 shadow"
              >
                {pickingImage ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <FontAwesome name="camera" size={14} color="#fff" />
                )}
              </Pressable>
            </View>

            <Text className="mt-3 text-base font-semibold text-gray-900 dark:text-white">
              {form.name || profile?.name}
            </Text>
            <Text className="text-sm text-violet-500 font-medium mt-0.5">{profile?.role.replace('_', ' ')}</Text>

            <View className="flex-row mt-3 gap-3">
              <Pressable
                onPress={pickImage}
                disabled={pickingImage}
                className="flex-row items-center bg-violet-50 dark:bg-violet-900/30 px-4 py-1.5 rounded-full border border-violet-200 dark:border-violet-700"
              >
                <FontAwesome name="image" size={12} color="#7C3AED" />
                <Text className="text-xs font-semibold text-violet-700 dark:text-violet-300 ml-1.5">
                  {pickingImage ? formatUploadProgress(uploadProgress) : hasPhoto ? 'Change Photo' : 'Upload Photo'}
                </Text>
              </Pressable>
              {hasPhoto && (
                <Pressable
                  onPress={removePhoto}
                  disabled={pickingImage}
                  className="flex-row items-center bg-red-50 dark:bg-red-900/20 px-4 py-1.5 rounded-full border border-red-200 dark:border-red-800"
                >
                  <FontAwesome name="trash-o" size={12} color="#EF4444" />
                  <Text className="text-xs font-semibold text-red-500 ml-1.5">Remove</Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* ── Editable fields ─────────────────────────────────── */}
          <View className="px-4 mt-6">
            <Text className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
              Personal Information
            </Text>
            <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-4">
              <Field
                isDark={isDark}
                label="Full Name"
                value={form.name}
                onChangeText={v => setForm(p => ({ ...p, name: v }))}
                placeholder="Your full name"
              />
              <Field
                isDark={isDark}
                label="Date of Birth"
                value={form.dateOfBirth}
                onChangeText={v => setForm(p => ({ ...p, dateOfBirth: v }))}
                placeholder="YYYY-MM-DD"
                hint="Format: YYYY-MM-DD"
              />
            </View>
          </View>

          <View className="px-4 mt-5">
            <Text className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
              Address
            </Text>
            <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-4">
              <Field
                isDark={isDark}
                label="Street Address"
                value={form.address}
                onChangeText={v => setForm(p => ({ ...p, address: v }))}
                placeholder="Street / Apartment / Block"
              />
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Field
                    isDark={isDark}
                    label="City"
                    value={form.city}
                    onChangeText={v => setForm(p => ({ ...p, city: v }))}
                    placeholder="City"
                  />
                </View>
                <View className="flex-1">
                  <Field
                    isDark={isDark}
                    label="State"
                    value={form.state}
                    onChangeText={v => setForm(p => ({ ...p, state: v }))}
                    placeholder="State"
                  />
                </View>
              </View>
              <Field
                isDark={isDark}
                label="Pin Code"
                value={form.pinCode}
                onChangeText={v => setForm(p => ({ ...p, pinCode: v }))}
                placeholder="6-digit pin code"
                keyboardType="numeric"
                maxLength={6}
              />
            </View>
          </View>

          {/* ── Read-only section ──────────────────────────────── */}
          <View className="px-4 mt-5">
            <Text className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3 px-1">
              Account Details (Cannot be changed)
            </Text>
            <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm px-4">
              <ReadOnlyField label="Email" value={profile?.email || ''} icon="envelope-o" />
              <ReadOnlyField label="Phone Number" value={profile?.phoneNumber || ''} icon="phone" />
              <ReadOnlyField label="Store" value={profile?.store?.name || 'Unassigned'} icon="shopping-bag" />
            </View>
          </View>

          {/* ── Save button ─────────────────────────────────────── */}
          <View className="px-4 mt-8">
            <Pressable
              onPress={handleSave}
              disabled={saving}
              className={`rounded-2xl py-4 items-center justify-center flex-row shadow-md ${
                saving ? 'bg-violet-400' : 'bg-violet-600 active:bg-violet-700'
              }`}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <FontAwesome name="check" size={16} color="#fff" />
                  <Text className="text-white text-base font-bold ml-2">Save Changes</Text>
                </>
              )}
            </Pressable>

            <Pressable onPress={() => router.back()} className="mt-3 py-4 items-center">
              <Text className="text-gray-500 dark:text-gray-400 text-base">Cancel</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
