import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { get } from '@/lib/storage';
import api from '@/services/auth.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { AuthButton, AuthScreen, AuthTitle, OtpInput, ResendCode } from '@/components/auth/AuthKit';

const VerifySignupOtp = () => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const fetchEmail = async () => {
      const storedEmail = await get('signupEmail');
      if (storedEmail) setEmail(storedEmail);
    };
    fetchEmail();
  }, []);

  const handleVerify = async () => {
    if (!email) {
      notifyError('Missing signup email. Please sign up again.', { title: 'Missing Email' });
      return;
    }

    const otpCode = otp.join('');
    if (!/^\d{6}$/.test(otpCode)) {
      notifyError('Please enter a valid 6-digit OTP.', { title: 'Invalid OTP' });
      return;
    }

    try {
      setLoading(true);
      await api.verifySignupOtp(email, otpCode);
      notifySuccess('OTP Verified', 'Signup complete!');
      router.push('/auth/signup-success');
    } catch (error: any) {
      const apiMsg = error?.response?.data?.message;
      notifyError(apiMsg || error, {
        fallbackMessage: 'Invalid OTP or server error.',
        title: 'Verification Failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (!email) {
      notifyError('Missing signup email. Please sign up again.', { title: 'Missing Email' });
      return false;
    }

    try {
      await api.resendSignupOtp(email);
      setOtp(['', '', '', '', '', '']);
      notifySuccess('OTP Resent', 'A new OTP was sent to your email.');
      return true;
    } catch (error: any) {
      const apiMsg = error?.response?.data?.message;
      notifyError(apiMsg || error, {
        fallbackMessage: 'Failed to resend OTP.',
        title: 'Resend Failed',
      });
      return false;
    }
  };

  return (
    <AuthScreen showBack footer={<AuthButton title="Verify" onPress={handleVerify} loading={loading} />}>
      <AuthTitle step="Step 2 of 2">Enter the code</AuthTitle>
      <Text className="text-[15px] text-[#6B6780] dark:text-gray-400 mb-4">
        We sent a 6-digit code to <Text className="font-bold text-[#15121F] dark:text-white">{email}</Text>
      </Text>
      <OtpInput value={otp} onChange={setOtp} />
      <ResendCode onResend={handleResendOTP} />
    </AuthScreen>
  );
};

export default VerifySignupOtp;
