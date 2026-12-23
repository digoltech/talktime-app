import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import api from '@/services/auth.service';
import { get, remove } from '@/lib/storage';
import { notifyError, notifySuccess } from '@/lib/toast';
import { resetNewPasswordSchema } from '@/validation/AuthValidation';
import { AuthButton, AuthField, AuthScreen, AuthTitle } from '@/components/auth/AuthKit';

const ResetNewPassword = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const fetchValues = async () => {
      const storedEmail = await get('forgotPasswordEmail');
      const storedOtp = await get('forgotPasswordOtp');
      if (storedEmail) setEmail(storedEmail);
      if (storedOtp) setOtp(storedOtp);
    };
    fetchValues();
  }, []);

  const handleResetPassword = async () => {
    if (!email || !otp) {
      notifyError('Reset session expired. Please verify your OTP again.', { title: 'Session Missing' });
      return;
    }

    try {
      resetNewPasswordSchema.parse({ confirmPassword, email, newPassword, otp });
      setLoading(true);

      await api.resetPassword({ email, newPassword, otp });

      notifySuccess('Password Reset', 'Your password has been reset successfully.');

      await Promise.all([remove('forgotPasswordEmail'), remove('forgotPasswordOtp')]);
      router.push('/auth/login');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        notifyError(error.errors?.[0]?.message || 'Check your input.', { title: 'Validation Error' });
      } else if (error.response?.status === 400) {
        notifyError(error.response?.data?.message || 'Check the provided email or OTP.', {
          title: 'Invalid Request',
        });
      } else if (error.response?.status === 429) {
        notifyError('Please try again later.', { title: 'Too Many Requests' });
      } else {
        notifyError(error, { fallbackMessage: 'Unexpected error occurred.', title: 'Error' });
      }
    } finally {
      setLoading(false);
    }
  };

  // Same rules as resetNewPasswordSchema
  const rules = [
    { label: 'At least 6 characters', met: newPassword.length >= 6 },
    { label: 'Both match', met: newPassword.length > 0 && newPassword === confirmPassword },
  ];

  return (
    <AuthScreen showBack footer={<AuthButton title="Save password" onPress={handleResetPassword} loading={loading} />}>
      <AuthTitle>Set new password</AuthTitle>
      <AuthField
        label="Code from email"
        value={otp}
        onChangeText={v => setOtp(v.replace(/\D/g, ''))}
        placeholder="6-digit code"
        keyboardType="numeric"
        maxLength={6}
      />
      <AuthField
        label="New password"
        password
        value={newPassword}
        onChangeText={setNewPassword}
        placeholder="Make a strong password"
        maxLength={20}
      />
      <AuthField
        label="Type it again"
        password
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Type it again"
        maxLength={20}
      />
      <View className="px-4 py-3 rounded-2xl bg-white dark:bg-gray-800">
        {rules.map(({ label, met }) => (
          <View key={label} className="flex-row items-center py-0.5">
            <Ionicons name="checkmark" size={16} color={met ? '#1E8E4A' : '#6B6780'} />
            <Text
              className={`ml-2 text-[13px] font-semibold ${met ? 'text-[#1E8E4A]' : 'text-[#6B6780] dark:text-gray-400'}`}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
    </AuthScreen>
  );
};

export default ResetNewPassword;
