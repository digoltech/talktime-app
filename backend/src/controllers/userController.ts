/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import {
  normalizeMediaReferenceArrayForStorage,
  normalizeMediaReferenceForStorage,
  resolveMediaReference,
  resolveMediaReferenceArray,
} from '../services/supabaseMediaService';
import { parsePagination } from '../utils/accessScope';
import { NotificationType } from '../utils/constants';
import { buildExportPayload } from '../utils/exportFile';
import { notify } from '../workers/notifications/notificationFactory';

const canStoreManagerAccessUser = (
  requestUser: Request['user'],
  targetStoreId: number | null | undefined
) => requestUser?.role !== 'STORE_MANAGER' || requestUser.storeId === targetStoreId;

export const addUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      email,
      phoneNumber,
      role,
      storeId,
      address,
      city,
      state,
      pinCode,
      aadharNumber,
      aadharImage,
      panCardNumber,
      panCardImage,
      profilePicture,
      dateOfBirth,
    } = req.body;
    const isStoreManager = req.user?.role === 'STORE_MANAGER';
    const assignedStoreId = isStoreManager ? req.user?.storeId : storeId;
    const targetRole = isStoreManager ? 'EMPLOYEE' : role;

    if (isStoreManager && assignedStoreId == null) {
      res.status(403).json({ message: 'Store manager must be assigned to a store to add users' });
      return;
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { phoneNumber }],
      },
    });

    if (existingUser) {
      res.status(409).json({ message: 'Email or phone number already in use' });
      return;
    }

    if (assignedStoreId) {
      const store = await prisma.store.findUnique({ where: { id: assignedStoreId } });
      if (!store) {
        res.status(400).json({ message: 'Invalid store ID' });
        return;
      }
    }

    const temporaryPassword = '123456';
    const hashedPassword = await bcrypt.hash(temporaryPassword, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phoneNumber,
        password: hashedPassword,
        role: targetRole,
        storeId: assignedStoreId || undefined,
        isActive: true,
        otpVerified: true,
        address: address || undefined,
        city: city || undefined,
        state: state || undefined,
        pinCode: pinCode || undefined,
        aadharNumber: aadharNumber || undefined,
        panCardNumber: panCardNumber || undefined,
        profilePicture: profilePicture || undefined,
        panCardImage: normalizeMediaReferenceForStorage(panCardImage, 'user-identity-documents'),
        aadharImage: normalizeMediaReferenceArrayForStorage(aadharImage, 'user-identity-documents'),
        dateOfBirth: dateOfBirth || undefined,
      },
    });

    res.status(201).json({
      message: `User - ${user.name} as ${user.role} at store - ${user.storeId} added successfully`,
      user: {
        name: user.name,
        phoneNumber: user.phoneNumber,
        role: user.role,
        storeId: user.storeId,
      },
    });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};

export const updateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      name,
      email,
      phoneNumber,
      role,
      storeId,
      address,
      city,
      state,
      pinCode,
      profilePicture,
      dateOfBirth,
      isActive,
      aadharNumber,
      panCardNumber,
      panCardImage,
      aadharImage,
    } = req.body;

    const user = await prisma.user.findUnique({ where: { id: Number(id) } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    if (!canStoreManagerAccessUser(req.user, user.storeId)) {
      res
        .status(403)
        .json({ message: 'Store managers can only manage users in their assigned store' });
      return;
    }

    if (email || phoneNumber) {
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [{ email: email || undefined }, { phoneNumber: phoneNumber || undefined }],
          NOT: { id: Number(id) },
        },
      });
      if (existingUser) {
        res.status(409).json({ message: 'Email or phone number already in use' });
        return;
      }
    }

    if (storeId !== undefined && req.user?.role !== 'STORE_MANAGER') {
      if (storeId !== null) {
        const store = await prisma.store.findUnique({ where: { id: storeId } });
        if (!store) {
          res.status(400).json({ message: 'Invalid store ID' });
          return;
        }
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: Number(id) },
      data: {
        name: name || undefined,
        email: email || undefined,
        phoneNumber: phoneNumber || undefined,
        role: req.user?.role === 'STORE_MANAGER' ? undefined : role || undefined,
        storeId:
          req.user?.role === 'STORE_MANAGER'
            ? undefined
            : storeId !== undefined
              ? storeId
              : undefined,
        address: address || undefined,
        city: city || undefined,
        state: state || undefined,
        pinCode: pinCode || undefined,
        profilePicture: profilePicture || undefined,
        dateOfBirth: dateOfBirth || undefined,
        aadharNumber: aadharNumber || undefined,
        aadharImage:
          aadharImage !== undefined
            ? normalizeMediaReferenceArrayForStorage(aadharImage, 'user-identity-documents')
            : undefined,
        panCardNumber: panCardNumber || undefined,
        panCardImage:
          panCardImage !== undefined
            ? normalizeMediaReferenceForStorage(panCardImage, 'user-identity-documents')
            : undefined,
        isActive: isActive !== undefined ? isActive : undefined,
      },
    });

    res.status(200).json({
      message: 'Employee updated successfully',
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        phoneNumber: updatedUser.phoneNumber,
        role: updatedUser.role,
        storeId: updatedUser.storeId,
        address: updatedUser.address,
        city: updatedUser.city,
        state: updatedUser.state,
        pinCode: updatedUser.pinCode,
        profilePicture: updatedUser.profilePicture,
        dateOfBirth: updatedUser.dateOfBirth,
      },
    });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({ where: { id: Number(id) } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    if (!canStoreManagerAccessUser(req.user, user.storeId)) {
      res
        .status(403)
        .json({ message: 'Store managers can only deactivate users in their assigned store' });
      return;
    }

    await prisma.user.update({
      where: { id: Number(id) },
      data: {
        isActive: false,
        refreshToken: null,
      },
    });

    res.status(200).json({ message: 'Employee deactivated successfully' });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};

export const reactivateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({ where: { id: Number(id), isActive: false } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    if (user.isActive) {
      res.status(400).json({ message: 'User is already active' });
      return;
    }

    const updatedUser = await prisma.user.update({
      where: { id: Number(id) },
      data: { isActive: true },
    });

    await notify({
      userIds: [updatedUser.id],
      title: 'Account reactivated',
      message: 'Your account has been reactivated. You can now log in.',
      type: NotificationType.USER_REACTIVATED,
      entity: 'User',
      entityId: updatedUser.id,
    });

    res.status(200).json({
      message: 'Employee reactivated successfully',
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        phoneNumber: updatedUser.phoneNumber,
        role: updatedUser.role,
        storeId: updatedUser.storeId,
      },
    });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};

export const permanentlyDeleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({ where: { id: Number(id), isActive: false } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    if (user.isActive) {
      res.status(400).json({ message: 'User is still active, first deactivate the user' });
      return;
    }

    await prisma.user.delete({ where: { id: Number(id) } });

    res.status(200).json({ message: 'Employee permanently deleted successfully' });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};

export const getMyProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        storeId: true,
        isActive: true,
        createdAt: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        profilePicture: true,
        dateOfBirth: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
      },
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    res.status(200).json({ user, message: 'Profile retrieved successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const updateMyProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const { name, address, city, state, pinCode, dateOfBirth, profilePicture } = req.body;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name: name || undefined,
        address: address || undefined,
        city: city || undefined,
        state: state || undefined,
        pinCode: pinCode || undefined,
        dateOfBirth: dateOfBirth || undefined,
        profilePicture: profilePicture !== undefined ? profilePicture : undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        storeId: true,
        isActive: true,
        createdAt: true,
        profilePicture: true,
        dateOfBirth: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        store: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({ user: updatedUser, message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user?.role === 'STORE_MANAGER') {
      res.status(403).json({ message: 'Store managers cannot access the global users list' });
      return;
    }

    const {
      page = 1,
      limit = 10,
      search,
      phoneNumber,
      role,
      storeId,
      storeName,
    } = req.query as {
      page?: number;
      limit?: number;
      search?: string;
      phoneNumber?: string;
      role?: 'EMPLOYEE' | 'ADMIN' | 'STORE_MANAGER';
      storeId?: string;
      storeName?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 10, 100);

    const userWhere: Prisma.UserWhereInput = {
      isActive: true,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { email: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { phoneNumber: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
        ],
      }),
      ...(phoneNumber && {
        phoneNumber: { contains: phoneNumber, mode: 'insensitive' as Prisma.QueryMode },
      }),
      ...(role && { role }),
      ...(storeId && { storeId: Number(storeId) }),
      ...(storeName && {
        store: { name: { contains: storeName, mode: 'insensitive' as Prisma.QueryMode } },
      }),
    };

    // Fetch users with pagination and filters
    const users = await prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        createdAt: true,
        storeId: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      skip,
      take: limitNumber,
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Count total users matching filters
    const totalUsers = await prisma.user.count({
      where: userWhere,
    });

    const totalPages = Math.ceil(totalUsers / limitNumber);

    res.status(200).json({
      message: 'Users retrieved successfully',
      users: users.map((user: any) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        storeId: user.storeId,
        storeName: user.store?.name || null,
      })),
      pagination: {
        currentPage: pageNumber,
        totalPages,
        totalUsers,
        limit: limitNumber,
      },
      filters: {
        search,
        phoneNumber,
        role,
        storeId,
        storeName,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        storeId: true,
        isActive: true,
        createdAt: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
        profilePicture: true,
        dateOfBirth: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        aadharNumber: true,
        aadharImage: true,
        panCardNumber: true,
        panCardImage: true,
        lastLogin: true,
      },
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    if (!canStoreManagerAccessUser(req.user, user.storeId)) {
      res
        .status(403)
        .json({ message: 'Store managers can only view users in their assigned store' });
      return;
    }

    const signedUser = {
      ...user,
      aadharImage: await resolveMediaReferenceArray(
        user.aadharImage,
        'user-identity-documents',
        3600
      ),
      panCardImage: await resolveMediaReference(user.panCardImage, 'user-identity-documents', 3600),
    };

    res.status(200).json({ user: signedUser, message: 'User retrieved successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getUserByStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.query as { storeId?: string };

    const whereClause: Prisma.StoreWhereInput = {
      ...(storeId && { id: Number(storeId) }),
    };

    const storeUserCounts = await prisma.store.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            users: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    const data = storeUserCounts.map((store: any) => ({
      storeId: store.id,
      storeName: store.name,
      userCount: store._count.users,
    }));

    res.status(200).json({
      message: 'Users by store retrieved successfully',
      data,
      filters: { storeId },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllDeactivatedUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
    } = req.query as {
      page?: number;
      limit?: number;
      search?: string;
    };
    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 10, 100);

    const where: Prisma.UserWhereInput = {
      isActive: false,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { email: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { phoneNumber: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
        ],
      }),
    };

    const deactivatedUsers = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        storeId: true,
        createdAt: true,
      },
      skip,
      take: limitNumber,
      orderBy: {
        createdAt: 'desc',
      },
    });

    const totalDeactivatedUsers = await prisma.user.count({
      where,
    });

    const totalPages = Math.ceil(totalDeactivatedUsers / limitNumber);

    res.status(200).json({
      message: 'Deactivated users retrieved successfully',
      users: deactivatedUsers,
      pagination: {
        currentPage: pageNumber,
        totalPages,
        totalUsers: totalDeactivatedUsers,
        limit: limitNumber,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const exportUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { format, role, search, storeId } = req.body as {
      format: 'csv' | 'xlsx' | 'json';
      role?: 'EMPLOYEE' | 'ADMIN' | 'STORE_MANAGER';
      search?: string;
      storeId?: number;
    };
    const requesterStoreId = req.user?.role === 'ADMIN' ? null : (req.user?.storeId ?? null);

    if (req.user?.role !== 'ADMIN' && !requesterStoreId) {
      res.status(403).json({ message: 'A store assignment is required to export users' });
      return;
    }

    const where: Prisma.UserWhereInput = {
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { email: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { phoneNumber: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
        ],
      }),
      ...(role && { role }),
      ...((requesterStoreId || storeId) && {
        storeId: Number(requesterStoreId ?? storeId),
      }),
    };

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        createdAt: true,
        storeId: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        store: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const rows = users.map((user: any) => ({
      address: user.address ?? '',
      city: user.city ?? '',
      createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : '',
      email: user.email,
      isActive: user.isActive,
      name: user.name,
      phoneNumber: user.phoneNumber,
      pinCode: user.pinCode ?? '',
      role: user.role,
      state: user.state ?? '',
      status: user.isActive ? 'ACTIVE' : 'DEACTIVATED',
      storeId: user.storeId ?? '',
      storeName: user.store?.name ?? '',
      userId: user.id,
    }));

    const payload = buildExportPayload(rows, format, 'users-export');
    res.status(200).json({ message: 'Users exported successfully', data: payload });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getUsersByStoreId = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      page = 1,
      limit = 10,
      search,
    } = req.query as {
      page?: number;
      limit?: number;
      search?: string;
    };
    const requestedStoreId = Number(id);
    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    if (
      req.user?.role === 'STORE_MANAGER' &&
      req.user.storeId !== null &&
      req.user.storeId !== requestedStoreId
    ) {
      res
        .status(403)
        .json({ message: 'Store managers can only view users in their assigned store' });
      return;
    }

    const store = await prisma.store.findUnique({
      where: { id: requestedStoreId },
      select: {
        id: true,
        name: true,
      },
    });

    if (!store) {
      res.status(404).json({ message: 'Store not found' });
      return;
    }

    const where: Prisma.UserWhereInput = {
      storeId: requestedStoreId,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { email: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
          { phoneNumber: { contains: search, mode: 'insensitive' as Prisma.QueryMode } },
        ],
      }),
    };

    const [users, totalUsers] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phoneNumber: true,
          role: true,
          isActive: true,
          storeId: true,
        },
        skip,
        take: limitNumber,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.status(200).json({
      message: 'Users retrieved successfully',
      pagination: {
        currentPage: pageNumber,
        totalPages: Math.ceil(totalUsers / limitNumber),
        totalUsers,
        limit: limitNumber,
      },
      store,
      storeName: store.name,
      totalUsers,
      users,
    });
    return;
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
    return;
  }
};
