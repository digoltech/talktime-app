import { useState, useEffect } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useColorScheme } from 'nativewind';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';

interface ProfileData {
  id: number;
  name: string;
  email: string;
  phoneNumber: string;
  role: string;
  profilePicture: string | null;
  dateOfBirth: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  store: { id: number; name: string } | null;
}

interface EditableFields {
  name: string;
  dateOfBirth: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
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
    name: '',
    dateOfBirth: '',
    address: '',
    city: '',
    state: '',
    pinCode: '',
    profilePicture: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);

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
          name: u.name || '',
          dateOfBirth: u.dateOfBirth ? u.dateOfBirth.split('T')[0] : '',
          address: u.address || '',
          city: u.city || '',
          state: u.state || '',
          pinCode: u.pinCode || '',
          profilePicture: u.profilePicture || '',
        });
      } catch (err: any) {
        Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to load profile' });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [accessToken]);

  // ─── Image picker ─────────────────────────────────────────────────────────
  const pickImage = async () => {
    setPickingImage(true);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Toast.show({ type: 'error', text1: 'Permission Denied', text2: 'Camera roll access is required.' });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'] as ImagePicker.MediaType[],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const mimeType = asset.mimeType || 'image/jpeg';
        const dataUri = `data:${mimeType};base64,${asset.base64}`;
        setForm(prev => ({ ...prev, profilePicture: dataUri }));
      }
    } finally {
      setPickingImage(false);
    }
  };

  const removePhoto = () => setForm(prev => ({ ...prev, profilePicture: '' }));

  // ─── Save ─────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.name.trim()) {
      Toast.show({ type: 'error', text1: 'Validation', text2: 'Name is required.' });
      return;
    }
    if (form.pinCode && !/^\d{6}$/.test(form.pinCode)) {
      Toast.show({ type: 'error', text1: 'Validation', text2: 'Pin code must be 6 digits.' });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string | undefined> = {
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state.trim() || undefined,
        pinCode: form.pinCode.trim() || undefined,
        profilePicture: form.profilePicture || undefined,
      };

      // Convert YYYY-MM-DD → ISO datetime
      if (form.dateOfBirth) {
        payload.dateOfBirth = new Date(form.dateOfBirth).toISOString();
      }

      await api.patch('/users/me', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      Toast.show({ type: 'success', text1: 'Profile Updated', text2: 'Your changes have been saved.' });
      router.back();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Update Failed',
        text2: err?.response?.data?.message || 'Something went wrong.',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── UI helpers ───────────────────────────────────────────────────────────
  const Field = ({
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType = 'default',
    hint,
    maxLength,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    keyboardType?: any;
    hint?: string;
    maxLength?: number;
  }) => (
    <View className="mb-4">
      <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wide">
        {label}
      </Text>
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

  const ReadOnlyField = ({ label, value, icon }: { label: string; value: string; icon: string }) => (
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

  // ─── Loading state ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View className="flex-1 bg-gray-50 dark:bg-gray-950 items-center justify-center">
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 48 }}
        >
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
                  <Text style={{ fontSize: 40, fontWeight: '700', color: '#fff' }}>{initials}</Text>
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
            <Text className="text-sm text-violet-500 font-medium mt-0.5">
              {profile?.role.replace('_', ' ')}
            </Text>

            <View className="flex-row mt-3 gap-3">
              <Pressable
                onPress={pickImage}
                className="flex-row items-center bg-violet-50 dark:bg-violet-900/30 px-4 py-1.5 rounded-full border border-violet-200 dark:border-violet-700"
              >
                <FontAwesome name="image" size={12} color="#7C3AED" />
                <Text className="text-xs font-semibold text-violet-700 dark:text-violet-300 ml-1.5">
                  {hasPhoto ? 'Change Photo' : 'Upload Photo'}
                </Text>
              </Pressable>
              {hasPhoto && (
                <Pressable
                  onPress={removePhoto}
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
                label="Full Name"
                value={form.name}
                onChangeText={v => setForm(p => ({ ...p, name: v }))}
                placeholder="Your full name"
              />
              <Field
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
                label="Street Address"
                value={form.address}
                onChangeText={v => setForm(p => ({ ...p, address: v }))}
                placeholder="Street / Apartment / Block"
              />
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Field
                    label="City"
                    value={form.city}
                    onChangeText={v => setForm(p => ({ ...p, city: v }))}
                    placeholder="City"
                  />
                </View>
                <View className="flex-1">
                  <Field
                    label="State"
                    value={form.state}
                    onChangeText={v => setForm(p => ({ ...p, state: v }))}
                    placeholder="State"
                  />
                </View>
              </View>
              <Field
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
