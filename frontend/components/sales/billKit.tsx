import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

export const soft = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };
export const ink = 'text-[#15121F] dark:text-white';
export const muted = 'text-[#6B6780] dark:text-gray-400';
export const card = 'rounded-[22px] bg-white dark:bg-gray-900';
export const line = 'border-t border-[#F0EFF6] dark:border-gray-800';

export const rupees = (n: number) => `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;
export const shortRupees = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(2)} L` : n >= 1000 ? `₹${(n / 1000).toFixed(1)}K` : rupees(n);
// 9876543210 -> 98XXX XX210
export const mask = (n?: string) => (n && n.length === 10 ? `${n.slice(0, 2)}XXX XX${n.slice(7)}` : (n ?? ''));
export const initials = (name?: string) =>
  name
    ? name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0].toUpperCase())
        .join('')
    : '—';
export const time = (d: string) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const methodName = (m?: string) => (m === 'UPI' ? 'UPI' : m === 'CARD' ? 'Card' : 'Cash');

export function CircleButton({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      style={soft}
      className="w-10 h-10 rounded-full items-center justify-center bg-white dark:bg-gray-900"
    >
      <Feather name={icon} size={20} color={icon === 'download' ? '#5B4BFF' : '#15121F'} />
    </Pressable>
  );
}

export function Badge({ red, text }: { text: string; red?: boolean }) {
  return (
    <View className={`mt-0.5 px-2 h-[22px] rounded-full justify-center ${red ? 'bg-[#FDECEC]' : 'bg-[#EEEDF5]'}`}>
      <Text className={`text-xs font-bold ${red ? 'text-[#C62828]' : 'text-[#6B6780]'}`}>{text}</Text>
    </View>
  );
}
