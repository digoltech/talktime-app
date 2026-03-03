import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

type FormModalProps = {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
};

export function FormModal({ visible, title, description, onClose, children }: FormModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} className="flex-1 justify-center items-center bg-black/55 px-4">
        <Pressable
          onPress={() => {}}
          className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-6 shadow-xl"
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-2">{title}</Text>
            {description ? (
              <Text className="text-gray-600 dark:text-gray-300 mb-4">{description}</Text>
            ) : null}
            <View>{children}</View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
