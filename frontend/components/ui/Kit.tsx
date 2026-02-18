import React from 'react';
import { View, Text, Pressable, Image, Switch, type ImageSourcePropType } from 'react-native';

/* Card */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <View className={`bg-white dark:bg-gray-800 rounded-2xl  p-3 ${className}`}>{children}</View>;
}

/* Section */
export function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-6">
      <Text className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">{title}</Text>
      {!!subtitle && <Text className="text-xs text-gray-600 dark:text-gray-400 mb-3">{subtitle}</Text>}
      {children}
    </View>
  );
}

/* ProgressBar */
export function ProgressBar({ value, of }: { value: number; of: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, of)) * 100));
  return (
    <View className="mb-5">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-sm font-medium text-gray-800 dark:text-gray-200">Progress</Text>
        <Text className="text-sm text-gray-600 dark:text-gray-400">
          {value}/{of}
        </Text>
      </View>
      <View className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
        <View className="h-2 bg-blue-600" style={{ width: `${pct}%` }} />
      </View>
    </View>
  );
}

/* PrimaryButton */
export function PrimaryButton({
  title,
  onPress,
  className = '',
}: {
  title: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: 'rgba(59,130,246,0.15)' }}
      className={`h-11 px-4 rounded-xl bg-primary active:bg-primary items-center justify-center ${className}`}
    >
      <Text className="text-white font-semibold text-sm">{title}</Text>
    </Pressable>
  );
}

/* Chip */
export function Chip({ text }: { text: string }) {
  return (
    <View className="px-2 py-0.5 mr-1 mb-1 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
      <Text className="text-[11px] text-gray-700 dark:text-gray-300">{text}</Text>
    </View>
  );
}

/* ToggleRow */

export function ToggleRow({
  title,
  subtitle,
  value,
  onToggle,
  chips,
  image,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onToggle: () => void;
  chips?: string[];
  image?: ImageSourcePropType;
}) {
  const IMG_H = 120;

  return (
    <Pressable
      onPress={onToggle}
      // android_ripple={{ color: 'rgba(16,185,129,0.10)' }} // green-ish ripple
      className={`rounded-2xl border overflow-hidden mb-3 relative
        ${
          value
            ? 'border-green-400 dark:border-green-600 bg-green-50/40 dark:bg-green-900/10'
            : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900'
        }`}
      accessibilityRole="button"
      accessibilityState={{ selected: value }}
      accessibilityLabel={`${title}${value ? ', selected' : ''}`}
    >
      {/* Top image (optional) */}
      {image && (
        <View
          className="w-full items-center justify-center"
          style={{
            backgroundColor: '#fff',
            borderBottomWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
            paddingVertical: 10,
          }}
        >
          <Image source={image} resizeMode="contain" style={{ width: '86%', height: IMG_H }} />
        </View>
      )}

      {/* Badge when selected */}
      {value && (
        <View className="absolute top-2 right-2 flex-row items-center px-2.5 h-7 rounded-full bg-green-600">
          <Text className="text-white text-xs font-bold mr-1">✓</Text>
          <Text className="text-white text-[11px] font-semibold">Selected</Text>
        </View>
      )}

      {/* Text area */}
      <View className="px-4 py-3">
        <View className="flex-row items-center">
          <View className="flex-1 pr-3">
            <Text
              className={`text-base font-semibold ${
                value ? 'text-green-900 dark:text-green-100' : 'text-gray-900 dark:text-gray-100'
              }`}
              numberOfLines={2}
            >
              {title}
            </Text>
          </View>
        </View>

        {!!subtitle && (
          <Text
            className={`mt-1 text-xs ${
              value ? 'text-green-700 dark:text-green-300' : 'text-gray-600 dark:text-gray-400'
            }`}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        )}

        {value && chips && chips.length > 0 && (
          <View className="flex-row flex-wrap mt-2">
            {chips.map(c => (
              <Chip key={c} text={c} />
            ))}
          </View>
        )}
      </View>
    </Pressable>
  );
}

/* OptionTile — tap to select, shows green "Selected" badge with a ✓ */
export function OptionTile({
  label,
  image,
  selected,
  severity = 'none',
  onPress,
}: {
  label: string;
  image?: ImageSourcePropType;
  selected: boolean;
  severity?: 'none' | 'low' | 'medium' | 'high';
  onPress: () => void;
}) {
  const base = 'w-[48%] mb-4 rounded-2xl overflow-hidden border relative';
  const notSel = 'border-purple-200 bg-red-50 dark:bg-red-900/20';

  return (
    <Pressable
      onPress={onPress}
      className={`${base} ${selected ? 'border-green-500' : notSel}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}${selected ? ', selected' : ''}`}
    >
      {image ? (
        <Image source={image} style={{ width: '100%', height: 140, resizeMode: 'cover', backgroundColor: '#fff' }} />
      ) : null}

      {/* label strip */}
      <View className={`${selected ? 'bg-green-50 dark:bg-green-900/20' : 'bg-white dark:bg-gray-900'} p-3`}>
        <Text
          className={`text-sm text-center ${
            selected ? 'text-green-700 dark:text-green-300 font-medium' : 'text-gray-800 dark:text-gray-200'
          }`}
        >
          {label}
        </Text>
      </View>

      {/* selected badge (top-right) */}
      {selected && (
        <View className="absolute top-2 right-2 flex-row items-center px-2.5 h-7 rounded-full bg-green-600">
          <Text className="text-white text-xs font-bold mr-1">✓</Text>
          <Text className="text-white text-[11px] font-semibold">Selected</Text>
        </View>
      )}
    </Pressable>
  );
}
