import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { set, get } from '@/lib/storage';
import api from '@/services/auth.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { verifyForgotPasswordOtpSchema } from '@/validation/AuthValidation';
import { AuthButton, AuthScreen, AuthTitle, OtpInput, ResendCode } from '@/components/auth/AuthKit';

const VerifyForgotPasswordOtp = () => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const router = useRouter();

  useEffect(() => {
    const fetchEmail = async () => {
      const storedEmail = await get('forgotPasswordEmail');
      if (storedEmail) setEmail(storedEmail);
    };
    fetchEmail();
  }, []);

  const handleVerify = async () => {
    if (!email) {
      notifyError('Missing email address. Please start from Forgot Password.', { title: 'Missing Email' });
      return;
    }

    try {
      setLoading(true);
      const otpCode = otp.join('');
      verifyForgotPasswordOtpSchema.parse({ email, otp: otpCode });

      await api.verifyForgotPasswordOtp(email, otpCode);

      notifySuccess('OTP Verified', 'You can now reset your password.');

      await set('forgotPasswordOtp', otpCode);
      router.push('/auth/reset-new-password');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        notifyError(error.errors?.[0]?.message || 'Invalid input.', { title: 'Validation Error' });
      } else if (error.response?.status === 400) {
        notifyError(error.response?.data?.message || 'Please check the OTP and try again.', {
          title: 'Invalid OTP',
        });
      } else if (error.response?.status === 429) {
        notifyError('Please try again later.', { title: 'Too Many Requests' });
      } else {
        notifyError(error, { fallbackMessage: 'Something went wrong. Please try again.', title: 'Unexpected Error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!email) {
      notifyError('Missing email address. Please start from Forgot Password.', { title: 'Missing Email' });
      return false;
    }

    try {
      await api.resendForgotPasswordOtp(email);
      notifySuccess('OTP Resent', 'Check your email again.');
      setOtp(['', '', '', '', '', '']);
      return true;
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Please try again later.', title: 'Failed to Resend' });
      return false;
    }
  };

  return (
    <AuthScreen showBack footer={<AuthButton title="Verify" onPress={handleVerify} loading={loading} />}>
      <AuthTitle>Enter the code</AuthTitle>
      <Text className="text-[15px] text-[#6B6780] dark:text-gray-400 mb-4">
        We sent a 6-digit code to <Text className="font-bold text-[#15121F] dark:text-white">{email}</Text>
      </Text>
      <OtpInput value={otp} onChange={setOtp} />
      <ResendCode onResend={handleResendOTP} />
    </AuthScreen>
  );
};

export default VerifyForgotPasswordOtp;
