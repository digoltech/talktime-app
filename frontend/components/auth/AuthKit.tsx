import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  Platform,
  TextInput,
  StatusBar,
  ScrollView,
  useColorScheme,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  type TextInputProps,
} from 'react-native';

const BRAND = '#5B4BFF';
const OTP_LENGTH = 6;

type AuthScreenProps = {
  children: React.ReactNode;
  footer: React.ReactNode;
  showBack?: boolean;
};

/* Screen with scrollable content and a footer pinned to the bottom */
export function AuthScreen({ children, footer, showBack = false }: AuthScreenProps) {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/auth/login'));

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View className="flex-1 px-5 pt-3 pb-5">
            {showBack && (
              <TouchableOpacity
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                className="w-11 h-11 mb-4 rounded-full items-center justify-center bg-white dark:bg-gray-800 shadow-sm"
              >
                <Ionicons name="chevron-back" size={20} color={isDark ? '#FFFFFF' : '#15121F'} />
              </TouchableOpacity>
            )}
            <View className="flex-1">{children}</View>
            <View className="pt-4">{footer}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AuthTitle({ children, step }: { children: string; step?: string }) {
  return (
    <View className="mb-4">
      {!!step && <Text className="text-[13px] text-[#6B6780] dark:text-gray-400">{step}</Text>}
      <Text className="text-[28px] font-extrabold tracking-tight text-[#15121F] dark:text-white">{children}</Text>
    </View>
  );
}

type AuthFieldProps = TextInputProps & { label: string; password?: boolean };

export function AuthField({ label, password = false, ...rest }: AuthFieldProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);

  return (
    <View className="mb-4">
      <Text className="text-[13px] font-semibold text-[#6B6780] dark:text-gray-400 mb-2">{label}</Text>
      <View
        className={`h-12 flex-row items-center px-3.5 rounded-2xl border-2 bg-white dark:bg-gray-800 ${
          focused ? 'border-[#5B4BFF]' : 'border-transparent'
        }`}
      >
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={password ? 'none' : rest.autoCapitalize}
          placeholderTextColor="#9C99AD"
          {...rest}
          secureTextEntry={password && !visible}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="flex-1 text-[15px] text-[#15121F] dark:text-white"
        />
        {password && (
          <TouchableOpacity
            onPress={() => setVisible(v => !v)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          >
            <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={BRAND} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

type AuthButtonProps = { title: string; onPress: () => void; loading?: boolean };

export function AuthButton({ loading = false, onPress, title }: AuthButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: loading, disabled: loading }}
      style={{
        alignItems: 'center',
        backgroundColor: BRAND,
        borderRadius: 999,
        elevation: 6,
        height: 52,
        justifyContent: 'center',
        opacity: loading ? 0.7 : 1,
        shadowColor: BRAND,
        shadowOffset: { height: 8, width: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      }}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text className="text-base font-bold text-white">{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function OtpInput({ onChange, value }: { value: string[]; onChange: (otp: string[]) => void }) {
  const inputs = useRef<(TextInput | null)[]>([]);
  const [focused, setFocused] = useState(-1);

  const handleChange = (text: string, index: number) => {
    const digit = text.replace(/\D/g, '').slice(-1);
    const next = [...value];
    next[index] = digit;
    onChange(next);
    if (digit && index < OTP_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  return (
    <View className="flex-row justify-between">
      {value.map((digit, index) => (
        <TextInput
          key={index}
          ref={ref => {
            inputs.current[index] = ref;
          }}
          accessibilityLabel={`Code digit ${index + 1}`}
          value={digit}
          onChangeText={text => handleChange(text, index)}
          onFocus={() => setFocused(index)}
          onBlur={() => setFocused(-1)}
          maxLength={1}
          keyboardType="numeric"
          className={`w-[14.5%] h-14 rounded-2xl border-2 text-center text-2xl font-extrabold bg-white dark:bg-gray-800 text-[#15121F] dark:text-white ${
            focused === index ? 'border-[#5B4BFF]' : 'border-[#E7E5F0] dark:border-gray-700'
          }`}
        />
      ))}
    </View>
  );
}

/* "Didn't get it? Send again in 0:24" */
export function ResendCode({ onResend }: { onResend: () => Promise<boolean> }) {
  const [seconds, setSeconds] = useState(30);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const handlePress = async () => {
    setSending(true);
    if (await onResend()) setSeconds(30);
    setSending(false);
  };

  return (
    <View className="flex-row mt-4">
      <Text className="text-sm text-[#6B6780] dark:text-gray-400">Didn&apos;t get it? </Text>
      <TouchableOpacity onPress={handlePress} disabled={seconds > 0 || sending} accessibilityRole="button">
        <Text className="text-sm font-bold text-[#5B4BFF]">
          {seconds > 0 ? `Send again in 0:${String(seconds).padStart(2, '0')}` : 'Send again'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
