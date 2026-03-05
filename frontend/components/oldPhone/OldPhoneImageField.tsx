import { useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as ImagePicker from 'expo-image-picker';
import { View, Text, Pressable, Image } from 'react-native';

import { notifyError } from '@/lib/toast';
import { uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

type OldPhoneImageFieldProps = {
  bucket?: string;
  fileNamePrefix?: string;
  folder?: string;
  helperText?: string;
  label: string;
  onChange: (uri: string) => void;
  onClear?: () => void;
  value?: string;
};

export default function OldPhoneImageField({
  bucket = 'old-phone-documents',
  fileNamePrefix = 'document',
  folder = 'old-phones/documents',
  helperText,
  label,
  onChange,
  onClear,
  value,
}: OldPhoneImageFieldProps) {
  const [loading, setLoading] = useState(false);

  const handlePick = async (fromCamera: boolean) => {
    try {
      setLoading(true);
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 1,
          });

      if (!result.canceled) {
        const uploaded = await uploadFileToSupabaseStorage({
          bucket,
          fileNamePrefix,
          folder,
          localUri: result.assets[0].uri,
          mimeType: result.assets[0].mimeType || 'image/jpeg',
        });
        onChange(uploaded.publicUrl);
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload image' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="mt-6">
      <Text className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">{label}</Text>
      {helperText ? <Text className="text-sm text-gray-600 dark:text-gray-400 mb-3">{helperText}</Text> : null}
      <Pressable
        onPress={() => handlePick(true)}
        disabled={loading}
        className="h-12 bg-blue-100 dark:bg-blue-900 rounded-xl justify-center items-center mb-2"
      >
        <Text className="text-blue-800 dark:text-blue-100 font-medium">{loading ? 'Opening...' : 'Take Photo'}</Text>
      </Pressable>
      <Pressable
        onPress={() => handlePick(false)}
        disabled={loading}
        className="h-12 bg-green-100 dark:bg-green-900 rounded-xl justify-center items-center"
      >
        <Text className="text-green-800 dark:text-green-100 font-medium">
          {loading ? 'Opening...' : 'Upload from Gallery'}
        </Text>
      </Pressable>
      {value ? (
        <View className="mt-3">
          <Image source={{ uri: value }} className="w-24 h-24 rounded-xl border border-gray-200 dark:border-gray-700" />
          <View className="flex-row items-center justify-between mt-2">
            <Text className="text-xs text-gray-500 dark:text-gray-400">Image selected</Text>
            {onClear ? (
              <Pressable onPress={onClear} className="flex-row items-center">
                <FontAwesome name="trash" size={12} color="#ef4444" />
                <Text className="text-xs font-semibold text-red-500 ml-1">Remove</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">No image selected</Text>
      )}
    </View>
  );
}
