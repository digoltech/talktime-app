import { createCrudService } from '@/services/core/request';

import type { RequestConfig, RequestOptions } from '@/services/core/types';

const crud = createCrudService('Auth request failed');

type LoginPayload = { identifier: string; password: string };
type SignupPayload = {
  name: string;
  email: string;
  password: string;
  phoneNumber: string;
  role: 'EMPLOYEE' | 'ADMIN';
  storeId: number;
};

const authService = {
  ...crud,
  login: (payload: LoginPayload, options?: RequestOptions) =>
    crud.post('/auth/login', payload, undefined, {
      ...(options || {}),
      context: { action: 'Login failed', endpoint: '/auth/login' },
    }),
  signup: (payload: SignupPayload, options?: RequestOptions) =>
    crud.post('/auth/signup', payload, undefined, {
      ...(options || {}),
      context: { action: 'Signup failed', endpoint: '/auth/signup' },
    }),
  refreshToken: (refreshToken: string, options?: RequestOptions) =>
    crud.post('/auth/refresh-token', { refreshToken }, undefined, {
      ...(options || {}),
      context: { action: 'Token refresh failed', endpoint: '/auth/refresh-token' },
    }),
  forgotPassword: (email: string, options?: RequestOptions) =>
    crud.post('/auth/forgot-password', { email }, undefined, {
      ...(options || {}),
      context: { action: 'Forgot password failed', endpoint: '/auth/forgot-password' },
    }),
  verifySignupOtp: (email: string, otp: string, options?: RequestOptions) =>
    crud.post('/auth/verify-otp', { email, otp }, undefined, {
      ...(options || {}),
      context: { action: 'OTP verification failed', endpoint: '/auth/verify-otp' },
    }),
  resendSignupOtp: (email: string, options?: RequestOptions) =>
    crud.post('/auth/resend-signup-otp', { email }, undefined, {
      ...(options || {}),
      context: { action: 'Resend OTP failed', endpoint: '/auth/resend-signup-otp' },
    }),
  verifyForgotPasswordOtp: (email: string, otp: string, options?: RequestOptions) =>
    crud.post('/auth/verify-forgot-password-otp', { email, otp }, undefined, {
      ...(options || {}),
      context: { action: 'OTP verification failed', endpoint: '/auth/verify-forgot-password-otp' },
    }),
  resendForgotPasswordOtp: (email: string, options?: RequestOptions) =>
    crud.post('/auth/resend-forgot-password-otp', { email }, undefined, {
      ...(options || {}),
      context: { action: 'Resend OTP failed', endpoint: '/auth/resend-forgot-password-otp' },
    }),
  resetPassword: (payload: { email: string; newPassword: string; otp: string }, options?: RequestOptions) =>
    crud.post('/auth/reset-password', payload, undefined, {
      ...(options || {}),
      context: { action: 'Reset password failed', endpoint: '/auth/reset-password' },
    }),
  changePassword: (
    payload: { newPassword: string; confirmPassword: string },
    options?: RequestOptions,
  ) =>
    crud.post('/auth/change-password', payload, undefined, {
      ...(options || {}),
      context: { action: 'Change password failed', endpoint: '/auth/change-password' },
    }),
  withConfigGet: <TResponse = unknown, TData = unknown>(
    url: string,
    config?: RequestConfig<TData>,
    options?: RequestOptions,
  ) => crud.get<TResponse, TData>(url, config, options),
};

export default authService;
