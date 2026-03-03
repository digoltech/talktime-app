import { Modal, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';

type ActionOption = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ternary' | 'outline' | 'success' | 'danger' | 'default' | 'disabled';
  disabled?: boolean;
};

type ActionSelectionModalProps = {
  visible: boolean;
  title: string;
  description?: string;
  options: ActionOption[];
  onClose: () => void;
};

export function ActionSelectionModal({
  visible,
  title,
  description,
  options,
  onClose,
}: ActionSelectionModalProps) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} className="flex-1 justify-center items-center bg-black/55 px-4">
        <Pressable
          onPress={() => {}}
          className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-6 w-full max-w-md shadow-xl"
        >
          <Text className="text-lg font-bold text-gray-900 dark:text-white">{title}</Text>
          {description ? (
            <Text className="text-sm text-gray-600 dark:text-gray-400 mt-1 mb-5">{description}</Text>
          ) : null}

          <View className="gap-3">
            {options.map((option) => (
              <Button
                key={option.label}
                title={option.label}
                variant={option.variant || 'primary'}
                size="small"
                onPress={option.onPress}
                disabled={option.disabled}
              />
            ))}
            <Button title="Cancel" variant="outline" size="small" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
