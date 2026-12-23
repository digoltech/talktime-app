import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useState, useCallback } from 'react';

import { set } from '@/lib/storage';
import api from '@/services/auth.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { signupSchema } from '@/validation/AuthValidation';
import { StoreSelector } from '@/components/common/StoreSelector';
import { AuthButton, AuthField, AuthScreen, AuthTitle } from '@/components/auth/AuthKit';

interface SignupForm {
  name: string;
  email: string;
  storeId: string;
  password: string;
  phoneNumber: string;
  confirmPassword: string;
  role: 'EMPLOYEE' | 'ADMIN';
}

const Signup = () => {
  const [form, setForm] = useState<SignupForm>({
    confirmPassword: '',
    email: '',
    name: '',
    password: '',
    phoneNumber: '',
    role: 'EMPLOYEE',
    storeId: '',
  });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleChange = useCallback((field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleSelectStore = (storeId: string) => {
    setForm(prev => ({ ...prev, storeId }));
  };

  const handleSignup = async () => {
    try {
      const normalizedForm = {
        ...form,
        email: form.email.trim(),
        name: form.name.trim(),
        phoneNumber: form.phoneNumber.trim(),
      };

      if (normalizedForm.password !== normalizedForm.confirmPassword) {
        notifyError('Passwords do not match.', { title: 'Password Mismatch' });
        return;
      }

      signupSchema.parse(normalizedForm);
      setLoading(true);
      await api.signup({
        email: normalizedForm.email,
        name: normalizedForm.name,
        password: normalizedForm.password,
        phoneNumber: normalizedForm.phoneNumber,
        role: 'EMPLOYEE',
        storeId: Number(normalizedForm.storeId),
      });

      await set('signupEmail', normalizedForm.email);
      notifySuccess('Signup Successful', 'OTP sent to your email.');

      router.push('/auth/verify-signup-otp');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        notifyError(error.errors?.[0]?.message || 'Check your input.', { title: 'Validation Error' });
      } else if (error.response?.status === 409) {
        notifyError(error.response?.data?.message || 'Email or phone already in use.', {
          title: 'Already Registered',
        });
      } else if (error.response?.status === 503) {
        notifyError(error.response?.data?.message || 'Unable to send OTP email. Check SMTP configuration.', {
          title: 'Email Service Error',
        });
      } else {
        notifyError(error, { fallbackMessage: 'Try again later.', title: 'Signup Failed' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen showBack footer={<AuthButton title="Send code to email" onPress={handleSignup} loading={loading} />}>
      <AuthTitle step="Step 1 of 2">Create account</AuthTitle>

      <AuthField
        label="Full name"
        value={form.name}
        onChangeText={v => handleChange('name', v)}
        placeholder="Your name"
      />
      <AuthField
        label="Email"
        value={form.email}
        onChangeText={v => handleChange('email', v)}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <AuthField
        label="Phone"
        value={form.phoneNumber}
        onChangeText={v => handleChange('phoneNumber', v)}
        placeholder="10-digit phone number"
        keyboardType="phone-pad"
        maxLength={10}
      />
      <AuthField
        label="Password"
        password
        value={form.password}
        onChangeText={v => handleChange('password', v)}
        placeholder="Make a strong password"
      />
      <AuthField
        label="Confirm password"
        password
        value={form.confirmPassword}
        onChangeText={v => handleChange('confirmPassword', v)}
        placeholder="Type it again"
      />

      <View className="mb-2">
        <Text className="text-[13px] font-semibold text-[#6B6780] dark:text-gray-400 mb-2">Store</Text>
        <StoreSelector selectedStoreId={form.storeId} onSelectStore={handleSelectStore} />
      </View>
    </AuthScreen>
  );
};

export default Signup;
