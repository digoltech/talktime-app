import { Pressable, View } from 'react-native';

export function AppSwitch({
  accessibilityLabel,
  onValueChange,
  value,
}: {
  accessibilityLabel?: string;
  onValueChange: (val: boolean) => void;
  value: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      className={`h-[30px] w-[50px] justify-center rounded-full p-[3px] ${
        value ? 'items-end bg-[#22C55E]' : 'items-start bg-[#E2E0EC] dark:bg-gray-700'
      }`}
    >
      <View className="h-6 w-6 rounded-full bg-white" style={{ boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.18)' }} />
    </Pressable>
  );
}
