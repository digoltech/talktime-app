import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';

import { set } from '@/lib/storage';
import api from '@/services/auth.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { forgotPasswordSchema } from '@/validation/AuthValidation';
import { AuthButton, AuthField, AuthScreen, AuthTitle } from '@/components/auth/AuthKit';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleForgotPassword = async () => {
    try {
      const trimmedEmail = email.trim();
      forgotPasswordSchema.parse({ email: trimmedEmail });
      setLoading(true);

      await api.forgotPassword(trimmedEmail);

      notifySuccess('Email Sent', 'Please check your email for the OTP to reset your password.');

      await set('forgotPasswordEmail', trimmedEmail);
      router.push('/auth/verify-forgot-password-otp');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        notifyError(error.errors?.[0]?.message || 'Enter a valid email address.', {
          title: 'Validation Error',
        });
      } else if (error.response?.status === 404) {
        notifyError('No account found with this email address.', { title: 'Email Not Found' });
      } else if (error.response?.status === 429) {
        notifyError('Please try again later.', { title: 'Too Many Requests' });
      } else {
        notifyError(error, {
          fallbackMessage: 'Unable to send reset email. Please check email configuration.',
          title: 'Error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen showBack footer={<AuthButton title="Send code" onPress={handleForgotPassword} loading={loading} />}>
      <AuthTitle>Forgot password?</AuthTitle>
      <Text className="text-[15px] leading-[21px] text-[#6B6780] dark:text-gray-400 mb-4">
        Enter your email. We will send a code to reset your password.
      </Text>
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />
    </AuthScreen>
  );
};

export default ForgotPassword;
