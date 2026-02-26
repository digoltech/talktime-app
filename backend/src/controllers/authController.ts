import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { logActivity } from '../services/auditService';
import {
  sendRegistrationOtpEmail,
  sendRegistrationSuccessEmail,
  sendResetPasswordOtpEmail,
  sendResetPasswordSuccessEmail,
} from '../services/emailService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  badRequestResponse,
  unauthorizedResponse,
  conflictResponse,
} from '../utils/apiResponse';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/tokenUtils';

export const signup = async (req: Request, res: Response): Promise<void> => {
  const { name, email, phoneNumber, password, role, storeId } = req.body;

  try {
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phoneNumber }],
      },
    });

    if (existingUser) {
      conflictResponse(res, 'User already exists with provided email or phone');
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phoneNumber,
        password: hashedPassword,
        otp: hashedOtp,
        otpExpiresAt,
        otpVerified: false,
        isActive: false,
        role: role || 'EMPLOYEE',
        storeId: storeId || undefined,
      },
    });

    await sendRegistrationOtpEmail(email, name, otp);

    createdResponse(res, { userId: user.id }, 'User registered. OTP sent to email.');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const resendSignupOtp = async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    if (user.otpVerified) {
      badRequestResponse(res, 'Account already verified');
      return;
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { email },
      data: {
        otp: hashedOtp,
        otpExpiresAt,
      },
    });

    await sendRegistrationOtpEmail(email, user.name, otp);

    successResponse(res, null, 'New OTP sent to email');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const confirmRegistration = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    if (user.otpVerified) {
      badRequestResponse(res, 'Account already verified');
      return;
    }

    if (!user.otp || !user.otpExpiresAt || new Date() > user.otpExpiresAt) {
      badRequestResponse(res, 'OTP expired or invalid');
      return;
    }

    const isOtpValid = await bcrypt.compare(otp, user.otp);
    if (!isOtpValid) {
      badRequestResponse(res, 'Invalid OTP');
      return;
    }

    await sendRegistrationSuccessEmail(user.email, user.name);

    await prisma.user.update({
      where: { email },
      data: {
        otp: null,
        otpExpiresAt: null,
        otpVerified: true,
        isActive: true,
      },
    });
    successResponse(res, null, 'Account verified successfully, Please Login');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { identifier, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { phoneNumber: identifier }],
      },
    });

    if (!user || !user.password) {
      unauthorizedResponse(res, 'Invalid credentials');
      return;
    }

    if (!user.isActive || !user.otpVerified) {
      unauthorizedResponse(res, 'Account not verified');
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      unauthorizedResponse(res, 'Invalid credentials');
      return;
    }

    const accessToken = generateAccessToken({ userId: user.id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user.id });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        refreshToken,
        lastLogin: new Date(),
      },
    });

    // Log Login Activity
    await logActivity({
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      userId: user.id,
      storeId: user.storeId,
      priority: 'LOW',
      ipAddress: req.ip,
      details: { role: user.role }
    });

    successResponse(
      res,
      {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          role: user.role,
          storeId: user.storeId,
        },
      },
      'Login successful'
    );
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { email },
      data: {
        otp: hashedOtp,
        otpExpiresAt: otpExpiresAt,
      },
    });
    await sendResetPasswordOtpEmail(email, user.name, otp);

    successResponse(res, null, 'OTP sent to email for password reset');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const resendForgotPasswordOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { email },
      data: {
        otp: hashedOtp,
        otpExpiresAt: otpExpiresAt,
      },
    });

    await sendResetPasswordOtpEmail(email, user.name, otp);

    successResponse(res, null, 'New OTP sent to email');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const verifyForgotPasswordOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, otp } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive) {
      notFoundResponse(res, 'User not found');
      return;
    }

    if (!user.otp || !user.otpExpiresAt || new Date() > user.otpExpiresAt) {
      badRequestResponse(res, 'OTP expired or invalid');
      return;
    }

    const isOtpValid = await bcrypt.compare(otp, user.otp);
    if (!isOtpValid) {
      badRequestResponse(res, 'Invalid OTP');
      return;
    }

    successResponse(res, null, 'OTP verified successfully, Please reset your password');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { email, otp, newPassword } = req.body;
  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    if (!user.otp || !user.otpExpiresAt || new Date() > user.otpExpiresAt) {
      badRequestResponse(res, 'OTP expired or invalid');
      return;
    }

    const isOtpValid = await bcrypt.compare(otp, user.otp);
    if (!isOtpValid) {
      badRequestResponse(res, 'Invalid OTP');
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { email },
      data: {
        password: hashedPassword,
        otp: null,
        otpExpiresAt: null,
      },
    });

    await sendResetPasswordSuccessEmail(email, user.name);

    successResponse(res, null, 'Password reset successfully, Please Login with new Password');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body;
  try {
    const user = await prisma.user.findFirst({
      where: { refreshToken },
    });

    if (!user) {
      unauthorizedResponse(res, 'Invalid refresh token');
      return;
    }

    try {
      const decoded = verifyRefreshToken(refreshToken);
      if (decoded.userId !== user.id) {
        unauthorizedResponse(res, 'Invalid refresh token');
        return;
      }
    // eslint-disable-next-line no-unused-vars
    } catch(error) {
      unauthorizedResponse(res, 'Invalid refresh token');
      return;
    }

    const accessToken = generateAccessToken({ userId: user.id, role: user.role });

    successResponse(res, { accessToken }, 'Access token refreshed');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { newPassword } = req.body;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      notFoundResponse(res, 'User not found');
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    successResponse(res, null, 'Password changed successfully');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    const user = await prisma.user.findFirst({
      where: { refreshToken },
    });

    if (!user) {
      unauthorizedResponse(res, 'Invalid refresh token');
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: null },
    });

    await logActivity({
        action: 'LOGOUT',
        entity: 'User',
        entityId: user.id,
        userId: user.id,
        storeId: user.storeId,
        priority: 'LOW',
        ipAddress: req.ip
    });

    successResponse(res, null, 'Logged out successfully');
  } catch(error){
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};
