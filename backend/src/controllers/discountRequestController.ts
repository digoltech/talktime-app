/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma, DiscountStatus, InventoryType, TaskPriority } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { createAdminTask, resolveTaskByRelatedEntity } from '../services/adminTaskService';
import { logActivity } from '../services/auditService';
import {
  ensureRecordStoreAccess,
  parsePagination,
  resolveScopedStoreId,
} from '../utils/accessScope';
import { NotificationType } from '../utils/constants';
import { getUpdatedFields } from '../utils/getUpdatedFields';
import { notify } from '../workers/notifications/notificationFactory';

export const addDiscountRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      inventoryType,
      inventoryId,
      discountId,
      customerName,
      originalPrice,
      requestedPrice,
      phoneVariantId,
      storeId,
    } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const store = await prisma.store.findUnique({ where: { id: storeId, isActive: true } });
    if (!store) {
      res.status(400).json({ message: 'Invalid or inactive store ID' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId, isActive: true } });
    if (!user) {
      res.status(400).json({ message: 'Invalid or inactive user' });
      return;
    }

    if (!(Number(originalPrice) > 0) || !(Number(requestedPrice) > 0)) {
      res.status(400).json({ message: 'Original price and requested price must be positive' });
      return;
    }

    if (Number(requestedPrice) >= Number(originalPrice)) {
      res.status(400).json({ message: 'Requested price must be lower than original price' });
      return;
    }

    // Validate inventory based on type
    let inventoryExists = false;
    if (inventoryType === InventoryType.NEW_PHONE) {
      const newPhone = await prisma.newPhone.findUnique({ where: { id: inventoryId } });
      inventoryExists = !!newPhone;
    } else if (inventoryType === InventoryType.OLD_PHONE) {
      const oldPhone = await prisma.oldPhone.findUnique({ where: { id: inventoryId } });
      inventoryExists = !!oldPhone;
      if (
        oldPhone &&
        (oldPhone.purchaseStatus !== 'APPROVED' ||
          !oldPhone.isPurchased ||
          !oldPhone.finalPurchasePrice ||
          Number(oldPhone.finalPurchasePrice) <= 0)
      ) {
        res
          .status(400)
          .json({ message: 'Discount requests are only allowed for priced, approved old phones' });
        return;
      }
    } else if (inventoryType === InventoryType.OTHER_INVENTORY) {
      const otherInventory = await prisma.otherInventory.findUnique({ where: { id: inventoryId } });
      inventoryExists = !!otherInventory;
    }
    if (!inventoryExists) {
      res.status(400).json({ message: 'Invalid inventory ID for the given type' });
      return;
    }

    if (phoneVariantId) {
      const phoneVariant = await prisma.phoneVariant.findUnique({ where: { id: phoneVariantId } });
      if (!phoneVariant) {
        res.status(400).json({ message: 'Invalid phone variant ID' });
        return;
      }
    }

    if (discountId) {
      const discount = await prisma.discount.findUnique({ where: { id: discountId } });
      if (!discount) {
        res.status(400).json({ message: 'Invalid discount ID' });
        return;
      }
    }

    const discountRequest = await prisma.discountRequest.create({
      data: {
        inventoryType,
        inventoryId,
        discountId: discountId ?? undefined,
        employeeId: userId,
        customerName: customerName ?? undefined,
        originalPrice,
        requestedPrice,
        status: DiscountStatus.PENDING,
        phoneVariantId: phoneVariantId ?? undefined,
        storeId,
      },
      include: {
        store: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
        phoneVariant: { select: { id: true, ram: true, storage: true, color: true } },
      },
    });

    if (!discountRequest) {
      res.status(500).json({ message: 'Failed to add discount request, please try again' });
      return;
    }

    // 🔔 Notify admins / store managers
    const admins = await prisma.user.findMany({
      where: {
        storeId,
        role: { in: ['ADMIN', 'STORE_MANAGER'] },
        isActive: true,
      },
      select: { id: true },
    });

    await notify({
      userIds: admins.map((u) => u.id),
      title: 'New discount request',
      message: `${discountRequest.employee.name} requested a discount`,
      type: NotificationType.DISCOUNT_REQUEST,
      entity: 'DiscountRequest',
      entityId: discountRequest.id,
    });

    // Create Admin Task
    await createAdminTask({
      title: 'Discount Approval Required',
      description: `Employee ${discountRequest.employee.name} requested discount for ${inventoryType}.`,
      priority: TaskPriority.HIGH,
      storeId,
      createdById: userId, // Employee who created it? Or system? The helper uses this as creator.
      relatedEntity: 'DISCOUNT_REQUEST',
      relatedId: discountRequest.id,
    });

    res.status(201).json({
      message: 'Discount request added successfully',
      discountRequest: {
        id: discountRequest.id,
        inventoryType: discountRequest.inventoryType,
        inventoryId: discountRequest.inventoryId,
        store: discountRequest.store,
        employee: discountRequest.employee,
      },
    });

    await logActivity({
      action: 'DISCOUNT_REQUESTED',
      entity: 'DiscountRequest',
      entityId: discountRequest.id,
      userId: userId,
      storeId: storeId,
      priority: TaskPriority.HIGH,
      details: {
        inventoryType,
        inventoryId,
        originalPrice: Number(originalPrice),
        requestedPrice: Number(requestedPrice),
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const updateDiscountRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      inventoryType,
      inventoryId,
      discountId,
      customerName,
      originalPrice,
      requestedPrice,
      phoneVariantId,
      storeId,
    } = req.body;

    const requestId = Number(id);

    const discountRequest = await prisma.discountRequest.findUnique({
      where: { id: requestId, isActive: true },
    });

    if (!discountRequest) {
      res.status(404).json({ message: 'Discount request not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, discountRequest.storeId)) return;

    if (storeId !== undefined) {
      const store = await prisma.store.findUnique({ where: { id: storeId, isActive: true } });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    if (inventoryType !== undefined || inventoryId !== undefined) {
      const invType = inventoryType ?? discountRequest.inventoryType;
      const invId = inventoryId ?? discountRequest.inventoryId;
      let inventoryExists = false;
      if (invType === InventoryType.NEW_PHONE) {
        const newPhone = await prisma.newPhone.findUnique({ where: { id: invId } });
        inventoryExists = !!newPhone;
      } else if (invType === InventoryType.OLD_PHONE) {
        const oldPhone = await prisma.oldPhone.findUnique({ where: { id: invId } });
        inventoryExists = !!oldPhone;
      } else if (invType === InventoryType.OTHER_INVENTORY) {
        const otherInventory = await prisma.otherInventory.findUnique({ where: { id: invId } });
        inventoryExists = !!otherInventory;
      }
      if (!inventoryExists) {
        res.status(400).json({ message: 'Invalid inventory ID for the given type' });
        return;
      }
    }

    if (phoneVariantId !== undefined) {
      const phoneVariant = await prisma.phoneVariant.findUnique({ where: { id: phoneVariantId } });
      if (!phoneVariant) {
        res.status(400).json({ message: 'Invalid phone variant ID' });
        return;
      }
    }

    if (discountId !== undefined) {
      const discount = await prisma.discount.findUnique({ where: { id: discountId } });
      if (!discount) {
        res.status(400).json({ message: 'Invalid discount ID' });
        return;
      }
    }

    const originalInput = {
      inventoryType: discountRequest.inventoryType,
      inventoryId: discountRequest.inventoryId,
      discountId: discountRequest.discountId,
      customerName: discountRequest.customerName,
      originalPrice: discountRequest.originalPrice,
      requestedPrice: discountRequest.requestedPrice,
      phoneVariantId: discountRequest.phoneVariantId,
      storeId: discountRequest.storeId,
    };

    const newInput: Record<string, any> = {};
    if (inventoryType !== undefined) newInput.inventoryType = inventoryType;
    if (inventoryId !== undefined) newInput.inventoryId = inventoryId;
    if (discountId !== undefined) newInput.discountId = discountId ?? null;
    if (customerName !== undefined) newInput.customerName = customerName ?? null;
    if (originalPrice !== undefined) newInput.originalPrice = originalPrice;
    if (requestedPrice !== undefined) newInput.requestedPrice = requestedPrice;
    if (phoneVariantId !== undefined) newInput.phoneVariantId = phoneVariantId ?? null;
    if (storeId !== undefined) newInput.storeId = storeId;

    const updatedFields = getUpdatedFields(originalInput, newInput);

    const updatedDiscountRequest = await prisma.discountRequest.update({
      where: { id: requestId },
      data: newInput,
      include: {
        store: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
        phoneVariant: { select: { id: true, ram: true, storage: true, color: true } },
      },
    });

    await notify({
      userIds: [updatedDiscountRequest.employeeId],
      title: `Discount ${updatedDiscountRequest.status.toLowerCase()}`,
      message:
        updatedDiscountRequest.status === DiscountStatus.MODIFIED
          ? `Modified price approved: ₹${updatedDiscountRequest.modifiedPrice}`
          : `Your discount request was ${updatedDiscountRequest.status.toLowerCase()}`,
      type: NotificationType.DISCOUNT_APPROVED,
      entity: 'DiscountRequest',
      entityId: updatedDiscountRequest.id,
    });

    res.status(200).json({
      message: 'Discount request updated successfully',
      updatedFields,
      discountRequest: {
        id: updatedDiscountRequest.id,
        inventoryType: updatedDiscountRequest.inventoryType,
        inventoryId: updatedDiscountRequest.inventoryId,
        store: updatedDiscountRequest.store,
        employee: updatedDiscountRequest.employee,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const reviewDiscountRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, modifiedPrice, adminComment } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const discountRequest = await prisma.discountRequest.findUnique({
      where: { id: Number(id), isActive: true },
    });

    if (!discountRequest) {
      res.status(404).json({ message: 'Discount request not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, discountRequest.storeId)) return;

    if (discountRequest.status !== DiscountStatus.PENDING) {
      res.status(400).json({ message: 'Discount request can only be reviewed if pending' });
      return;
    }

    const updateData: any = {
      status,
      adminComment: adminComment ?? undefined,
    };

    if (status === DiscountStatus.MODIFIED) {
      if (!modifiedPrice) {
        res.status(400).json({ message: 'Modified price is required for MODIFIED status' });
        return;
      }
      updateData.modifiedPrice = modifiedPrice;
    } else if (status === DiscountStatus.APPROVED || status === DiscountStatus.REJECTED) {
      // No additional requirements
    } else {
      res.status(400).json({ message: 'Invalid status for review' });
      return;
    }

    const updatedDiscountRequest = await prisma.discountRequest.update({
      where: { id: Number(id) },
      data: updateData,
      include: {
        store: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
      },
    });

    if (!updatedDiscountRequest.employeeId) return;

    const notificationMeta = {
      [DiscountStatus.APPROVED]: {
        type: NotificationType.DISCOUNT_APPROVED,
        title: 'Discount approved',
        message: 'Your discount request has been approved',
      },
      [DiscountStatus.REJECTED]: {
        type: NotificationType.DISCOUNT_REJECTED,
        title: 'Discount rejected',
        message: 'Your discount request was rejected',
      },
      [DiscountStatus.MODIFIED]: {
        type: NotificationType.DISCOUNT_MODIFIED,
        title: 'Discount modified',
        message: `Modified price approved: ₹${updatedDiscountRequest.modifiedPrice}`,
      },
    } as const;

    const meta = notificationMeta[updatedDiscountRequest.status as keyof typeof notificationMeta];

    await notify({
      userIds: [updatedDiscountRequest.employeeId],
      title: meta.title,
      message: meta.message,
      type: meta.type,
      entity: 'DiscountRequest',
      entityId: updatedDiscountRequest.id,
    });

    // Auto-resolve task if it exists
    if (
      status === DiscountStatus.APPROVED ||
      status === DiscountStatus.REJECTED ||
      status === DiscountStatus.MODIFIED
    ) {
      await resolveTaskByRelatedEntity(
        'DISCOUNT_REQUEST',
        updatedDiscountRequest.id,
        `Discount request was ${status} by Admin.`
      );
    }

    res.status(200).json({
      message: `Discount request reviewed successfully`,
      discountRequest: {
        id: updatedDiscountRequest.id,
        status: updatedDiscountRequest.status,
        modifiedPrice: updatedDiscountRequest.modifiedPrice,
        adminComment: updatedDiscountRequest.adminComment,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const deleteDiscountRequest = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const discountRequest = await prisma.discountRequest.findUnique({
      where: { id: Number(id) },
    });
    if (!discountRequest) {
      res.status(404).json({ message: 'Discount request not found' });
      return;
    }

    await prisma.discountRequest.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    res.status(200).json({ message: `Discount request deactivated successfully` });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllDiscountRequests = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      search,
      inventoryType,
      status,
      storeId,
      employeeId,
      isActive,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      inventoryType?: string;
      status?: string;
      storeId?: string;
      employeeId?: string;
      isActive?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.DiscountRequestWhereInput = { isActive: true };

    if (search) {
      const keywords = search.trim().split(/\s+/);
      where.AND = keywords.map((word) => ({
        OR: [{ customerName: { contains: word, mode: 'insensitive' } }],
      }));
    }

    if (inventoryType && inventoryType.trim().length > 0) {
      const requestedTypes = inventoryType
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof InventoryType => Object.hasOwn(InventoryType, s));
      if (requestedTypes.length > 0) {
        where.inventoryType = { in: requestedTypes };
      }
    }

    if (status && status.trim().length > 0) {
      const requestedStatuses = status
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof DiscountStatus => Object.hasOwn(DiscountStatus, s));
      if (requestedStatuses.length > 0) {
        where.status = { in: requestedStatuses };
      }
    }

    if (scope.storeId !== undefined) where.storeId = scope.storeId;
    if (req.user?.role === 'EMPLOYEE') {
      where.employeeId = req.user.id;
    } else if (employeeId) {
      where.employeeId = Number(employeeId);
    }
    if (isActive) where.isActive = isActive === 'true';

    const [discountRequests, total] = await Promise.all([
      prisma.discountRequest.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          inventoryType: true,
          inventoryId: true,
          customerName: true,
          originalPrice: true,
          requestedPrice: true,
          status: true,
          store: { select: { id: true, name: true } },
          employee: { select: { id: true, name: true } },
          createdAt: true,
        },
      }),
      prisma.discountRequest.count({ where }),
    ]);

    res.status(200).json({
      message: 'Discount requests retrieved successfully',
      discountRequests,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getDiscountRequestById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const discountRequest = await prisma.discountRequest.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        inventoryType: true,
        inventoryId: true,
        discountId: true,
        customerName: true,
        originalPrice: true,
        requestedPrice: true,
        status: true,
        adminComment: true,
        modifiedPrice: true,
        phoneVariantId: true,
        storeId: true,
        employeeId: true,
        createdAt: true,
        updatedAt: true,
        store: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
        phoneVariant: { select: { id: true, ram: true, storage: true, color: true } },
      },
    });

    if (!discountRequest) {
      res.status(404).json({ message: 'Discount request not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, discountRequest.storeId)) return;

    res.status(200).json({ message: 'Discount request retrieved successfully', discountRequest });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getDiscountByInventoryId = async (req: Request, res: Response): Promise<void> => {
  try {
    const { inventoryType, inventoryId, phoneVariantId } = req.query as {
      inventoryType: string;
      inventoryId: string;
      phoneVariantId?: string;
    };

    if (!inventoryType || !inventoryId) {
      res.status(400).json({ message: 'inventoryType and inventoryId are required' });
      return;
    }

    if (!(inventoryType in InventoryType)) {
      res.status(400).json({ message: 'Invalid inventoryType' });
      return;
    }

    const invType = InventoryType[inventoryType as keyof typeof InventoryType];
    let inventoryExists = false;
    if (invType === InventoryType.NEW_PHONE) {
      const newPhone = await prisma.newPhone.findUnique({ where: { id: Number(inventoryId) } });
      inventoryExists = !!newPhone;
    } else if (invType === InventoryType.OLD_PHONE) {
      const oldPhone = await prisma.oldPhone.findUnique({ where: { id: Number(inventoryId) } });
      inventoryExists = !!oldPhone;
    } else if (invType === InventoryType.OTHER_INVENTORY) {
      const otherInventory = await prisma.otherInventory.findUnique({
        where: { id: Number(inventoryId) },
      });
      inventoryExists = !!otherInventory;
    }
    if (!inventoryExists) {
      res.status(400).json({ message: 'Invalid inventory ID for the given type' });
      return;
    }

    const discountRequest = await prisma.discountRequest.findFirst({
      where: {
        inventoryType: invType,
        inventoryId: Number(inventoryId),
        ...(phoneVariantId ? { phoneVariantId: Number(phoneVariantId) } : {}),
        status: { in: [DiscountStatus.APPROVED, DiscountStatus.MODIFIED, DiscountStatus.PENDING] },
        isActive: true,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        inventoryType: true,
        inventoryId: true,
        discountId: true,
        customerName: true,
        originalPrice: true,
        requestedPrice: true,
        status: true,
        modifiedPrice: true,
        phoneVariantId: true,
        store: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
        createdAt: true,
      },
    });

    if (!discountRequest) {
      res
        .status(404)
        .json({ message: 'No approved or modified discount found for this inventory item' });
      return;
    }

    res.status(200).json({ message: 'Discount retrieved successfully', discountRequest });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};
