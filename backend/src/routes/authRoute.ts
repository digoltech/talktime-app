import { Router } from 'express';

import {
  signup,
  resendSignupOtp,
  confirmRegistration,
  login,
  forgotPassword,
  verifyForgotPasswordOtp,
  resendForgotPasswordOtp,
  resetPassword,
  refreshToken,
  changePassword,
  logout,
} from '../controllers/authController';
import { authenticate } from '../middlewares/auth';
import { authRateLimiter, authWriteRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateRequest';
import {
  signupBodySchema,
  loginBodySchema,
  confirmRegistrationBodySchema,
  resendRegistrationOtpBodySchema,
  forgotPasswordBodySchema,
  verifyForgotPasswordOtpBodySchema,
  resendForgotPasswordOtpBodySchema,
  resetPasswordBodySchema,
  refreshTokenBodySchema,
  changePasswordBodySchema,
} from '../schemas/authSchema';

const router = Router();

router.use(authRateLimiter);

router.post('/signup', authWriteRateLimiter, validateRequest({ body: signupBodySchema }), signup);

router.post(
  '/resend-signup-otp',
  authWriteRateLimiter,
  validateRequest({ body: resendRegistrationOtpBodySchema }),
  resendSignupOtp
);

router.post(
  '/confirm-registration',
  authWriteRateLimiter,
  validateRequest({ body: confirmRegistrationBodySchema }),
  confirmRegistration
);

router.post('/login', authWriteRateLimiter, validateRequest({ body: loginBodySchema }), login);

router.post(
  '/forgot-password',
  authWriteRateLimiter,
  validateRequest({ body: forgotPasswordBodySchema }),
  forgotPassword
);

router.post(
  '/resend-forgot-password-otp',
  authWriteRateLimiter,
  validateRequest({ body: resendForgotPasswordOtpBodySchema }),
  resendForgotPasswordOtp
);

router.post(
  '/verify-forgot-password-otp',
  authWriteRateLimiter,
  validateRequest({ body: verifyForgotPasswordOtpBodySchema }),
  verifyForgotPasswordOtp
);

router.post(
  '/reset-password',
  authWriteRateLimiter,
  validateRequest({ body: resetPasswordBodySchema }),
  resetPassword
);

router.post('/refresh-token', validateRequest({ body: refreshTokenBodySchema }), refreshToken);
router.post(
  '/change-password',
  authenticate,
  validateRequest({ body: changePasswordBodySchema }),
  changePassword
);

router.post('/logout', logout);

export default router;
