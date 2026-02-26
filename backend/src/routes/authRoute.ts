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
import { authRateLimiter } from '../middlewares/rateLimiter';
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

router.post('/signup', validateRequest({ body: signupBodySchema }), signup);

router.post(
  '/resend-signup-otp',
  validateRequest({ body: resendRegistrationOtpBodySchema }),
  resendSignupOtp
);

router.post(
  '/confirm-registration',
  validateRequest({ body: confirmRegistrationBodySchema }),
  confirmRegistration
);

router.post('/login', validateRequest({ body: loginBodySchema }), login);

router.post(
  '/forgot-password',
  validateRequest({ body: forgotPasswordBodySchema }),
  forgotPassword
);

router.post(
  '/resend-forgot-password-otp',
  validateRequest({ body: resendForgotPasswordOtpBodySchema }),
  resendForgotPasswordOtp
);

router.post(
  '/verify-forgot-password-otp',
  validateRequest({ body: verifyForgotPasswordOtpBodySchema }),
  verifyForgotPasswordOtp
);

router.post('/reset-password', validateRequest({ body: resetPasswordBodySchema }), resetPassword);

router.post('/refresh-token', validateRequest({ body: refreshTokenBodySchema }), refreshToken);
router.post(
  '/change-password',
  authenticate,
  validateRequest({ body: changePasswordBodySchema }),
  changePassword
);

router.post('/logout', logout);

export default router;
