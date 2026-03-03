import { Modal, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { Button } from '@/components/ui/Button';

type DeleteConfirmationModalProps = {
  visible: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteConfirmationModal({
  visible,
  title = 'Confirm Delete',
  message,
  confirmLabel = 'Delete',
  loading = false,
  onCancel,
  onConfirm,
}: DeleteConfirmationModalProps) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
      <Pressable onPress={onCancel} className="flex-1 justify-center items-center bg-black/55 px-4">
        <Pressable
          onPress={() => {}}
          className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-6 w-full max-w-md shadow-xl"
        >
          <View className="flex-row items-center">
            <View className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 items-center justify-center mr-4">
              <MaterialIcons name="warning" size={24} color="#ef4444" />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold text-gray-900 dark:text-white">{title}</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-400 mt-1">{message}</Text>
            </View>
          </View>

          <View className="flex-row justify-end gap-3 mt-6">
            <View className="flex-1">
              <Button
                title="Cancel"
                variant="outline"
                size="small"
                onPress={onCancel}
                disabled={loading}
              />
            </View>
            <View className="flex-1">
              <Button
                title={loading ? `${confirmLabel}...` : confirmLabel}
                variant="danger"
                size="small"
                onPress={onConfirm}
                loading={loading}
                disabled={loading}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
