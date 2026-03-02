import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  conflictResponse,
  badRequestResponse,
  forbiddenResponse,
  paginatedResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';
import { buildExportPayload } from '../utils/exportFile';
import { decrypt, encrypt } from '../utils/encryption';

export const addStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, address, city, pinCode, state, googleMapsLink, whatsappLink } = req.body;

    const existingStore = await prisma.store.findFirst({
      where: { name },
    });

    if (existingStore) {
      conflictResponse(res, 'Store name already in use');
      return;
    }

    const store = await prisma.store.create({
      data: {
        name,
        address,
        city,
        pinCode,
        state,
        googleMapsLink,
        whatsappLink,
      },
    });

    createdResponse(res, { id: store.id, name: store.name }, 'Store added successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestedStoreId = Number(id);
    const { name, address, city, pinCode, state, googleMapsLink, whatsappLink } = req.body;

    if (
      req.user?.role === 'STORE_MANAGER' &&
      req.user.storeId !== null &&
      req.user.storeId !== requestedStoreId
    ) {
      forbiddenResponse(res, 'Store managers can only update their assigned store');
      return;
    }

    const store = await prisma.store.findUnique({ where: { id: requestedStoreId } });
    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    if (name) {
      const existingStore = await prisma.store.findFirst({
        where: {
          name,
          NOT: { id: requestedStoreId },
        },
      });
      if (existingStore) {
        conflictResponse(res, 'Store name already in use');
        return;
      }
    }

    const updatedStore = await prisma.store.update({
      where: { id: requestedStoreId },
      data: {
        name: name || undefined,
        address: address || undefined,
        city: city || undefined,
        pinCode: pinCode || undefined,
        state: state || undefined,
        googleMapsLink: googleMapsLink || undefined,
        whatsappLink: whatsappLink || undefined,
      },
    });

    successResponse(
      res,
      { id: updatedStore.id, name: updatedStore.name },
      'Store updated successfully'
    );
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const deleteStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const store = await prisma.store.findUnique({ where: { id: Number(id) } });
    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    // Check if store has associated users or inventory
    const associatedUsers = await prisma.user.count({ where: { storeId: Number(id) } });
    const associatedNewPhones = await prisma.newPhone.count({ where: { storeId: Number(id) } });
    const associatedOldPhones = await prisma.oldPhone.count({ where: { storeId: Number(id) } });

    if (associatedUsers > 0 || associatedNewPhones > 0 || associatedOldPhones > 0) {
      badRequestResponse(res, 'Cannot delete store with associated users or inventory');
      return;
    }

    await prisma.store.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    successResponse(res, { id: Number(id) }, 'Store deleted successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const reactivateStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const store = await prisma.store.findUnique({ where: { id: Number(id), isActive: false } });
    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    if (store.isActive) {
      badRequestResponse(res, 'Store is already active');
      return;
    }

    await prisma.store.update({
      where: { id: Number(id) },
      data: { isActive: true },
    });

    successResponse(res, { id: store.id, name: store.name }, 'Store reactivated successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getAllStores = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      search,
      city,
      state,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      city?: string;
      state?: string;
    };

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    const skip = (pageNumber - 1) * limitNumber;

    const where: Prisma.StoreWhereInput = {
      isActive: true,
    };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { address: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { city: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { state: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ];
    }
    if (city) {
      where.city = { contains: city, mode: Prisma.QueryMode.insensitive };
    }
    if (state) {
      where.state = { contains: state, mode: Prisma.QueryMode.insensitive };
    }

    const [stores, total] = await Promise.all([
      prisma.store.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          pinCode: true,
          state: true,
          googleMapsLink: true,
          whatsappLink: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.store.count({ where }),
    ]);

    paginatedResponse(
      res,
      stores,
      {
        page: pageNumber,
        limit: limitNumber,
        total,
        totalPages: Math.ceil(total / limitNumber),
      },
      'Stores retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getStoreById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const requestedStoreId = Number(id);

    if (
      req.user?.role === 'STORE_MANAGER' &&
      req.user.storeId !== null &&
      req.user.storeId !== requestedStoreId
    ) {
      forbiddenResponse(res, 'Store managers can only view their assigned store');
      return;
    }

    const store = await prisma.store.findUnique({
      where: { id: requestedStoreId },
      select: {
        id: true,
        name: true,
        isActive: true,
        address: true,
        city: true,
        pinCode: true,
        state: true,
        googleMapsLink: true,
        whatsappLink: true,
        createdAt: true,
        updatedAt: true,
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    successResponse(res, store, 'Store retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getDeactivatedStores = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '10',
      search,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
    };

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    const skip = (pageNumber - 1) * limitNumber;

    const where: Prisma.StoreWhereInput = {
      isActive: false,
    };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { address: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { city: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { state: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ];
    }

    const [stores, total] = await Promise.all([
      prisma.store.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          pinCode: true,
          state: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.store.count({ where }),
    ]);

    paginatedResponse(
      res,
      stores,
      {
        page: pageNumber,
        limit: limitNumber,
        total,
        totalPages: Math.ceil(total / limitNumber),
      },
      'Deactivated stores retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportStores = async (req: Request, res: Response): Promise<void> => {
  try {
    const { city, format, search, state } = req.body as {
      city?: string;
      format: 'csv' | 'xlsx' | 'json';
      search?: string;
      state?: string;
    };
    const requesterStoreId = req.user?.role === 'ADMIN' ? null : req.user?.storeId ?? null;

    if (req.user?.role !== 'ADMIN' && !requesterStoreId) {
      forbiddenResponse(res, 'A store assignment is required to export stores');
      return;
    }

    const where: Prisma.StoreWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { address: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { city: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { state: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ];
    }
    if (city) {
      where.city = { contains: city, mode: Prisma.QueryMode.insensitive };
    }
    if (state) {
      where.state = { contains: state, mode: Prisma.QueryMode.insensitive };
    }
    if (requesterStoreId) {
      where.id = Number(requesterStoreId);
    }

    const stores = await prisma.store.findMany({
      where,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        isActive: true,
        googleMapsLink: true,
        whatsappLink: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const rows = stores.map(item => ({
      address: item.address ?? '',
      city: item.city ?? '',
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
      googleMapsLink: item.googleMapsLink ?? '',
      isActive: item.isActive,
      name: item.name,
      pinCode: item.pinCode ?? '',
      state: item.state ?? '',
      status: item.isActive ? 'ACTIVE' : 'DEACTIVATED',
      storeId: item.id,
      updatedAt: item.updatedAt ? new Date(item.updatedAt).toISOString() : '',
      whatsappLink: item.whatsappLink ?? '',
    }));

    const payload = buildExportPayload(rows, format, 'stores-export');
    successResponse(res, payload, 'Stores exported successfully');
  } catch (error) {
    errorResponse(res, 'Failed to export stores', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Update WhatsApp Cloud API configuration for a store
 * Credentials are encrypted before storage
 */
export const updateWhatsAppConfig = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const { whatsappPhoneNumberId, whatsappBusinessAccId, whatsappAccessToken } = req.body;

    const store = await prisma.store.findUnique({ where: { id: Number(id) } });
    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    // Validate required fields
    if (!whatsappPhoneNumberId || !whatsappBusinessAccId || !whatsappAccessToken) {
      badRequestResponse(
        res,
        'whatsappPhoneNumberId, whatsappBusinessAccId, and whatsappAccessToken are all required'
      );
      return;
    }

    // Encrypt sensitive credentials before storing
    const encryptedToken = encrypt(whatsappAccessToken);

    await prisma.store.update({
      where: { id: Number(id) },
      data: {
        whatsappPhoneNumberId,
        whatsappBusinessAccId,
        whatsappAccessToken: encryptedToken,
      },
    });

    // Log the configuration update (without sensitive data)
    console.info(`WhatsApp config updated for store ${id} by user ${userId}`);

    successResponse(
      res,
      {
        storeId: Number(id),
        whatsappPhoneNumberId,
        whatsappBusinessAccId,
        configured: true,
      },
      'WhatsApp configuration updated successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to update WhatsApp configuration', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Get WhatsApp configuration status for a store
 * Returns only status info, NOT the actual credentials
 */
export const getWhatsAppConfigStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const store = await prisma.store.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        name: true,
        whatsappPhoneNumberId: true,
        whatsappBusinessAccId: true,
        whatsappAccessToken: true, // We need this to check if it's configured, but won't return it
      },
    });

    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    // Never expose the actual token
    const isConfigured = !!(
      store.whatsappPhoneNumberId &&
      store.whatsappBusinessAccId &&
      store.whatsappAccessToken
    );

    successResponse(
      res,
      {
        storeId: store.id,
        storeName: store.name,
        isConfigured,
        whatsappPhoneNumberId: store.whatsappPhoneNumberId || null,
        whatsappBusinessAccId: store.whatsappBusinessAccId || null,
        // Token masked for security
        hasAccessToken: !!store.whatsappAccessToken,
      },
      'WhatsApp configuration status retrieved'
    );
  } catch (error) {
    errorResponse(res, 'Failed to get WhatsApp configuration status', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Test WhatsApp connection for a store
 * Decrypts credentials and makes a test API call to Meta
 */
export const testWhatsAppConnection = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const store = await prisma.store.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        name: true,
        whatsappPhoneNumberId: true,
        whatsappBusinessAccId: true,
        whatsappAccessToken: true,
      },
    });

    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    if (!store.whatsappPhoneNumberId || !store.whatsappBusinessAccId || !store.whatsappAccessToken) {
      badRequestResponse(res, 'WhatsApp is not configured for this store');
      return;
    }

    // Decrypt the access token
    let decryptedToken: string;
    try {
      decryptedToken = decrypt(store.whatsappAccessToken);
    } catch {
      errorResponse(res, 'Failed to decrypt WhatsApp credentials. Please reconfigure.', 400, 'DECRYPT_ERROR');
      return;
    }

    // Make a test API call to Meta to verify credentials
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v18.0';
    const testUrl = `https://graph.facebook.com/${apiVersion}/${store.whatsappPhoneNumberId}`;

    try {
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        successResponse(
          res,
          {
            storeId: store.id,
            storeName: store.name,
            connectionStatus: 'success',
            phoneNumberDetails: {
              verified_name: data.verified_name,
              display_phone_number: data.display_phone_number,
              quality_rating: data.quality_rating,
            },
          },
          'WhatsApp connection test successful'
        );
      } else {
        const errorData = await response.json();
        errorResponse(
          res,
          `WhatsApp API returned error: ${errorData.error?.message || 'Unknown error'}`,
          400,
          'WHATSAPP_API_ERROR'
        );
      }
    } catch (fetchError) {
      errorResponse(
        res,
        `Failed to connect to WhatsApp API: ${(fetchError as Error).message}`,
        500,
        'CONNECTION_ERROR'
      );
    }
  } catch (error) {
    errorResponse(res, 'Failed to test WhatsApp connection', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Clear WhatsApp configuration for a store
 */
export const clearWhatsAppConfig = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const store = await prisma.store.findUnique({ where: { id: Number(id) } });
    if (!store) {
      notFoundResponse(res, 'Store not found');
      return;
    }

    await prisma.store.update({
      where: { id: Number(id) },
      data: {
        whatsappPhoneNumberId: null,
        whatsappBusinessAccId: null,
        whatsappAccessToken: null,
      },
    });

    console.info(`WhatsApp config cleared for store ${id} by user ${userId}`);

    successResponse(
      res,
      { storeId: Number(id), configured: false },
      'WhatsApp configuration cleared successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to clear WhatsApp configuration', 500, 'INTERNAL_ERROR', error as Error);
  }
};
