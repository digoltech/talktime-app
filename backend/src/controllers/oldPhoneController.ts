// controllers/oldPhoneController.ts

/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma, InventoryType, PurchaseStatus, TaskPriority } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { createAdminTask, resolveTaskByRelatedEntity } from '../services/adminTaskService';
import { logActivity } from '../services/auditService';
import {
  normalizeMediaReferenceForStorage,
  resolveMediaReference,
} from '../services/supabaseMediaService';
import {
  ensureRecordStoreAccess,
  parsePagination,
  resolveScopedStoreId,
} from '../utils/accessScope';
import { NotificationType } from '../utils/constants';
import { buildExportPayload } from '../utils/exportFile';
import { getUpdatedFields } from '../utils/getUpdatedFields';
import { notify } from '../workers/notifications/notificationFactory';

export const addOldPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      imei,
      brand,
      model,
      color,
      storage,
      ram,
      condition,
      photos,
      cashifyForm1,
      cashifyForm2,
      cashifyForm3,
      cashifyForm4,
      cashifyPrice,
      customerId,
      accessories,
      basePrice,
      purchaseReceipt,
      paymentProof,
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

    if (customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: customerId } });
      if (!customer) {
        res.status(400).json({ message: 'Invalid customer ID' });
        return;
      }
    }

    const oldPhone = await prisma.oldPhone.create({
      data: {
        imei: imei ?? undefined,
        brand,
        model,
        color,
        storage,
        ram,
        condition: condition ?? undefined,
        photos: photos ?? [],
        cashifyForm1: cashifyForm1 ?? undefined,
        cashifyForm2: cashifyForm2 ?? undefined,
        cashifyForm3: cashifyForm3 ?? undefined,
        cashifyForm4: cashifyForm4 ?? undefined,
        cashifyPrice: cashifyPrice ?? undefined,
        customerId: customerId ?? undefined,
        accessories: accessories ?? undefined,
        basePrice: basePrice ?? undefined,
        purchaseReceipt: normalizeMediaReferenceForStorage(purchaseReceipt, 'old-phone-documents'),
        paymentProof: normalizeMediaReferenceForStorage(paymentProof, 'old-phone-documents'),
        storeId,
        addedById: userId,
        purchaseStatus: PurchaseStatus.PENDING,
        isPurchased: false,
      },
      include: {
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
    });

    if (!oldPhone) {
      res.status(500).json({ message: 'Failed to add old phone, please try again' });
      return;
    }

    const pricingUsers = await prisma.user.findMany({
      where: {
        storeId,
        role: { in: ['ADMIN', 'STORE_MANAGER'] },
        isActive: true,
      },
      select: { id: true },
    });

    await notify({
      userIds: pricingUsers.map((u) => u.id),
      title: 'Old phone added',
      message: `${oldPhone.brand} ${oldPhone.model} added for pricing`,
      type: NotificationType.OLD_PHONE_ADDED,
      entity: 'OldPhone',
      entityId: oldPhone.id,
    });

    // Create Admin Task
    await createAdminTask({
      title: 'Price Assignment Required',
      description: `Employee ${oldPhone.addedBy.name} added ${oldPhone.brand} ${oldPhone.model} for pricing.`,
      priority: TaskPriority.HIGH,
      storeId,
      createdById: userId,
      relatedEntity: 'OLD_PHONE',
      relatedId: oldPhone.id,
    });

    await logActivity({
      action: 'INVENTORY_ADDED',
      entity: 'OldPhone',
      entityId: oldPhone.id,
      userId: userId,
      storeId: storeId,
      priority: TaskPriority.MEDIUM,
      details: { brand, model, customerId },
    });

    res.status(201).json({
      message: 'Old phone added successfully',
      oldPhone: {
        id: oldPhone.id,
        brand: oldPhone.brand,
        model: oldPhone.model,
        store: oldPhone.store,
        addedBy: oldPhone.addedBy,
        customer: oldPhone.customer,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const assignPrice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { pricingMin, pricingMax, comment } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: Number(id), isActive: true },
    });

    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.storeId)) return;

    if (oldPhone.purchaseStatus !== PurchaseStatus.PENDING) {
      res.status(400).json({ message: 'Price can only be assigned if pending' });
      return;
    }

    const updateData = {
      pricingMin: pricingMin ? new Prisma.Decimal(pricingMin) : undefined,
      pricingMax: pricingMax ? new Prisma.Decimal(pricingMax) : undefined,
      comment: comment,
    };

    const updatedOldPhone = await prisma.oldPhone.update({
      where: { id: Number(id) },
      data: updateData,
    });

    await notify({
      userIds: [oldPhone.addedById],
      title: 'Old phone price assigned',
      message: `Price range set for ${oldPhone.brand} ${oldPhone.model}`,
      type: NotificationType.OLD_PHONE_PRICE_ASSIGNED,
      entity: 'OldPhone',
      entityId: oldPhone.id,
    });

    await resolveTaskByRelatedEntity('OLD_PHONE', oldPhone.id, 'Price assigned by Admin');

    await logActivity({
      action: 'PRICE_ASSIGNED',
      entity: 'OldPhone',
      entityId: oldPhone.id,
      userId: userId,
      storeId: oldPhone.storeId, // Can infer from oldPhone if available? Yes.
      priority: TaskPriority.HIGH,
      details: { pricingMin, pricingMax, comment },
    });

    res.status(200).json({
      message: 'Price assigned successfully',
      oldPhone: {
        id: updatedOldPhone.id,
        pricingMin: updatedOldPhone.pricingMin,
        pricingMax: updatedOldPhone.pricingMax,
        comment: updatedOldPhone.comment,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const finalizePurchase = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, finalPurchasePrice, customerId, comment } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: Number(id), isActive: true },
    });

    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.storeId)) return;

    if (oldPhone.purchaseStatus !== PurchaseStatus.PENDING) {
      res.status(400).json({ message: 'Purchase can only be finalized if pending' });
      return;
    }

    const updateData: any = {
      purchaseStatus: status,
      comment: comment,
    };

    if (status === PurchaseStatus.APPROVED) {
      if (!finalPurchasePrice || !customerId) {
        res
          .status(400)
          .json({ message: 'Final purchase price and customer ID are required for approval' });
        return;
      }
      const customer = await prisma.customer.findUnique({ where: { id: customerId } });
      if (!customer) {
        res.status(400).json({ message: 'Invalid customer ID' });
        return;
      }
      updateData.finalPurchasePrice = new Prisma.Decimal(finalPurchasePrice);
      updateData.customerId = customerId;
      updateData.isPurchased = true;
      updateData.purchasedAt = new Date();
      updateData.boughtById = userId;
    } else if (status === PurchaseStatus.REJECTED) {
      updateData.isPurchased = false;
    }

    const updatedOldPhone = await prisma.oldPhone.update({
      where: { id: Number(id) },
      data: updateData,
      include: {
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        boughtBy: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
    });

    if (updatedOldPhone.purchaseStatus === PurchaseStatus.APPROVED) {
      await notify({
        userIds: [updatedOldPhone.addedById],
        title: 'Old phone purchase approved',
        message: `Approved at ₹${updatedOldPhone.finalPurchasePrice}`,
        type: NotificationType.OLD_PHONE_PURCHASE_APPROVED,
        entity: 'OldPhone',
        entityId: updatedOldPhone.id,
      });
    }

    if (updatedOldPhone.purchaseStatus === PurchaseStatus.REJECTED) {
      await notify({
        userIds: [updatedOldPhone.addedById],
        title: 'Old phone purchase rejected',
        message: `Purchase rejected for ${updatedOldPhone.brand} ${updatedOldPhone.model}`,
        type: NotificationType.OLD_PHONE_PURCHASE_REJECTED,
        entity: 'OldPhone',
        entityId: updatedOldPhone.id,
      });
    }

    res.status(200).json({
      message: `Old phone purchase updated successfully`,
      oldPhone: {
        id: updatedOldPhone.id,
        brand: updatedOldPhone.brand,
        model: updatedOldPhone.model,
        purchaseStatus: updatedOldPhone.purchaseStatus,
        finalPurchasePrice: updatedOldPhone.finalPurchasePrice,
        isPurchased: updatedOldPhone.isPurchased,
        purchasedAt: updatedOldPhone.purchasedAt,
        // boughtBy: updatedOldPhone.boughtBy,
        // customer: updatedOldPhone.customer,
        // store: updatedOldPhone.store,
        // addedBy: updatedOldPhone.addedBy,
        // comment: updatedOldPhone.comment,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const updateOldPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      imei,
      brand,
      model,
      color,
      storage,
      ram,
      condition,
      photos,
      cashifyForm1,
      cashifyForm2,
      cashifyForm3,
      cashifyForm4,
      cashifyPrice,
      customerId,
      accessories,
      basePrice,
      purchaseReceipt,
      paymentProof,
      storeId,
      comment,
    } = req.body;

    const phoneId = Number(id);

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: phoneId, isActive: true },
    });

    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.storeId)) return;

    if (storeId !== undefined) {
      const store = await prisma.store.findUnique({ where: { id: storeId, isActive: true } });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    if (customerId !== undefined) {
      const customer = await prisma.customer.findUnique({ where: { id: customerId } });
      if (!customer) {
        res.status(400).json({ message: 'Invalid customer ID' });
        return;
      }
    }

    const originalInput = {
      imei: oldPhone.imei,
      brand: oldPhone.brand,
      model: oldPhone.model,
      color: oldPhone.color,
      storage: oldPhone.storage,
      ram: oldPhone.ram,
      condition: oldPhone.condition,
      photos: oldPhone.photos,
      cashifyForm1: oldPhone.cashifyForm1,
      cashifyForm2: oldPhone.cashifyForm2,
      cashifyForm3: oldPhone.cashifyForm3,
      cashifyForm4: oldPhone.cashifyForm4,
      cashifyPrice: oldPhone.cashifyPrice,
      customerId: oldPhone.customerId,
      accessories: oldPhone.accessories,
      basePrice: oldPhone.basePrice,
      purchaseReceipt: oldPhone.purchaseReceipt,
      paymentProof: oldPhone.paymentProof,
      storeId: oldPhone.storeId,
      comment: oldPhone.comment,
    };

    const newInput: Record<string, any> = {};
    if (imei !== undefined) newInput.imei = imei ?? null;
    if (brand !== undefined) newInput.brand = brand;
    if (model !== undefined) newInput.model = model;
    if (color !== undefined) newInput.color = color;
    if (storage !== undefined) newInput.storage = storage;
    if (ram !== undefined) newInput.ram = ram;
    if (condition !== undefined) newInput.condition = condition ?? null;
    if (photos !== undefined) newInput.photos = photos ?? [];
    if (cashifyForm1 !== undefined) newInput.cashifyForm1 = cashifyForm1 ?? null;
    if (cashifyForm2 !== undefined) newInput.cashifyForm2 = cashifyForm2 ?? null;
    if (cashifyForm3 !== undefined) newInput.cashifyForm3 = cashifyForm3 ?? null;
    if (cashifyForm4 !== undefined) newInput.cashifyForm4 = cashifyForm4 ?? null;
    if (cashifyPrice !== undefined) newInput.cashifyPrice = cashifyPrice ?? null;
    if (customerId !== undefined) newInput.customerId = customerId ?? null;
    if (accessories !== undefined) newInput.accessories = accessories ?? null;
    if (basePrice !== undefined) newInput.basePrice = basePrice ?? null;
    if (purchaseReceipt !== undefined) {
      newInput.purchaseReceipt = purchaseReceipt
        ? normalizeMediaReferenceForStorage(purchaseReceipt, 'old-phone-documents')
        : null;
    }
    if (paymentProof !== undefined) {
      newInput.paymentProof = paymentProof
        ? normalizeMediaReferenceForStorage(paymentProof, 'old-phone-documents')
        : null;
    }
    if (storeId !== undefined) newInput.storeId = storeId;
    if (comment !== undefined) newInput.comment = comment ?? null;

    const updatedFields = getUpdatedFields(originalInput, newInput);

    const updatedOldPhone = await prisma.oldPhone.update({
      where: { id: phoneId },
      data: newInput,
      include: {
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({
      message: 'Old phone updated successfully',
      updatedFields,
      oldPhone: {
        id: updatedOldPhone.id,
        brand: updatedOldPhone.brand,
        model: updatedOldPhone.model,
        store: updatedOldPhone.store,
        addedBy: updatedOldPhone.addedBy,
        customer: updatedOldPhone.customer,
        comment: updatedOldPhone.comment,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const updatePricing = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { pricingMin, pricingMax, finalPurchasePrice, basePrice, cashifyPrice } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: Number(id), isActive: true },
    });

    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.storeId)) return;

    const updateData: any = {};
    if (pricingMin !== undefined) updateData.pricingMin = new Prisma.Decimal(pricingMin);
    if (pricingMax !== undefined) updateData.pricingMax = new Prisma.Decimal(pricingMax);
    if (finalPurchasePrice !== undefined)
      updateData.finalPurchasePrice = new Prisma.Decimal(finalPurchasePrice);
    if (basePrice !== undefined) updateData.basePrice = basePrice;
    if (cashifyPrice !== undefined) updateData.cashifyPrice = cashifyPrice;

    const updatedOldPhone = await prisma.oldPhone.update({
      where: { id: Number(id) },
      data: updateData,
    });

    res.status(200).json({
      message: 'Pricing updated successfully',
      oldPhone: {
        id: updatedOldPhone.id,
        pricingMin: updatedOldPhone.pricingMin,
        pricingMax: updatedOldPhone.pricingMax,
        finalPurchasePrice: updatedOldPhone.finalPurchasePrice,
        basePrice: updatedOldPhone.basePrice,
        cashifyPrice: updatedOldPhone.cashifyPrice,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const deleteOldPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: Number(id) },
    });
    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.storeId)) return;

    const associatedSale = await prisma.sale.count({
      where: {
        inventoryType: InventoryType.OLD_PHONE,
        inventoryId: Number(id),
      },
    });
    if (associatedSale > 0) {
      res.status(400).json({ message: 'Cannot delete phone with associated sales' });
      return;
    }

    await prisma.oldPhone.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    res
      .status(200)
      .json({ message: `${oldPhone.brand}-${oldPhone.model} Phone deactivated successfully` });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllOldPhones = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      search,
      brand,
      model,
      color,
      storage,
      ram,
      storeId,
      purchaseStatus,
      isPurchased,
      condition,
      isActive,
      pricingStatus,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      brand?: string;
      model?: string;
      color?: string;
      storage?: string;
      ram?: string;
      storeId?: string;
      purchaseStatus?: string;
      isPurchased?: string;
      condition?: string;
      isActive?: string;
      pricingStatus?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.OldPhoneWhereInput = { isActive: true };

    if (search) {
      const keywords = search.trim().split(/\s+/);
      where.AND = keywords.map((word) => ({
        OR: [
          { brand: { contains: word, mode: 'insensitive' } },
          { model: { contains: word, mode: 'insensitive' } },
          { color: { contains: word, mode: 'insensitive' } },
          { storage: { contains: word, mode: 'insensitive' } },
          { ram: { contains: word, mode: 'insensitive' } },
          { imei: { contains: word, mode: 'insensitive' } },
          { condition: { contains: word, mode: 'insensitive' } },
        ],
      }));
    }
    if (brand) where.brand = { contains: brand, mode: Prisma.QueryMode.insensitive };
    if (model) where.model = { contains: model, mode: Prisma.QueryMode.insensitive };
    if (color) where.color = { contains: color, mode: Prisma.QueryMode.insensitive };
    if (storage) where.storage = { contains: storage, mode: Prisma.QueryMode.insensitive };
    if (ram) where.ram = { contains: ram, mode: Prisma.QueryMode.insensitive };
    if (scope.storeId !== undefined) where.storeId = scope.storeId;
    if (isPurchased) where.isPurchased = isPurchased === 'true';
    if (condition) where.condition = { contains: condition, mode: Prisma.QueryMode.insensitive };
    if (isActive) where.isActive = isActive === 'true';

    const andFilters = Array.isArray(where.AND) ? [...where.AND] : where.AND ? [where.AND] : [];
    if (pricingStatus === 'PENDING') {
      andFilters.push({
        OR: [{ finalPurchasePrice: null }, { finalPurchasePrice: { lte: 0 } }],
      });
    } else if (pricingStatus === 'PRICED') {
      andFilters.push({
        finalPurchasePrice: { gt: 0 },
      });
    }
    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    if (purchaseStatus && purchaseStatus.trim().length > 0) {
      const requested = purchaseStatus
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof PurchaseStatus => Object.hasOwn(PurchaseStatus, s));

      if (requested.length > 0) {
        where.purchaseStatus = { in: requested };
      } else {
        where.purchaseStatus = { in: [PurchaseStatus.PENDING, PurchaseStatus.APPROVED] };
      }
    } else {
      where.purchaseStatus = { in: [PurchaseStatus.PENDING, PurchaseStatus.APPROVED] };
    }

    const [oldPhones, total] = await Promise.all([
      prisma.oldPhone.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          imei: true,
          brand: true,
          model: true,
          color: true,
          store: { select: { id: true, name: true } },
          addedById: true,
          addedBy: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          storage: true,
          ram: true,
          condition: true,
          photos: true,
          pricingMin: true,
          pricingMax: true,
          finalPurchasePrice: true,
          purchaseStatus: true,
          isPurchased: true,
          purchasedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.oldPhone.count({ where }),
    ]);

    res.status(200).json({
      message: 'Old phones retrieved successfully',
      oldPhones,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const exportOldPhones = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      brand,
      color,
      condition,
      format,
      isPurchased,
      model,
      purchaseStatus,
      pricingStatus,
      ram,
      search,
      storage,
      storeId,
    } = req.body as {
      brand?: string;
      color?: string;
      condition?: string;
      format: 'csv' | 'xlsx' | 'json';
      isPurchased?: string;
      model?: string;
      purchaseStatus?: string;
      pricingStatus?: string;
      ram?: string;
      search?: string;
      storage?: string;
      storeId?: number;
    };
    const requesterStoreId = req.user?.role === 'ADMIN' ? null : (req.user?.storeId ?? null);

    if (req.user?.role !== 'ADMIN' && !requesterStoreId) {
      res.status(403).json({ message: 'A store assignment is required to export old phones' });
      return;
    }

    const where: Prisma.OldPhoneWhereInput = { isActive: true };

    if (search) {
      const keywords = search.trim().split(/\s+/);
      where.AND = keywords.map((word) => ({
        OR: [
          { brand: { contains: word, mode: 'insensitive' } },
          { model: { contains: word, mode: 'insensitive' } },
          { color: { contains: word, mode: 'insensitive' } },
          { storage: { contains: word, mode: 'insensitive' } },
          { ram: { contains: word, mode: 'insensitive' } },
          { imei: { contains: word, mode: 'insensitive' } },
          { condition: { contains: word, mode: 'insensitive' } },
        ],
      }));
    }
    if (brand) where.brand = { contains: brand, mode: Prisma.QueryMode.insensitive };
    if (model) where.model = { contains: model, mode: Prisma.QueryMode.insensitive };
    if (color) where.color = { contains: color, mode: Prisma.QueryMode.insensitive };
    if (storage) where.storage = { contains: storage, mode: Prisma.QueryMode.insensitive };
    if (ram) where.ram = { contains: ram, mode: Prisma.QueryMode.insensitive };
    if (requesterStoreId) {
      where.storeId = Number(requesterStoreId);
    } else if (storeId) {
      where.storeId = Number(storeId);
    }
    if (isPurchased !== undefined && isPurchased !== '') where.isPurchased = isPurchased === 'true';
    if (condition) where.condition = { contains: condition, mode: Prisma.QueryMode.insensitive };

    const andFilters = Array.isArray(where.AND) ? [...where.AND] : where.AND ? [where.AND] : [];
    if (pricingStatus === 'PENDING') {
      andFilters.push({
        OR: [{ finalPurchasePrice: null }, { finalPurchasePrice: { lte: 0 } }],
      });
    } else if (pricingStatus === 'PRICED') {
      andFilters.push({
        finalPurchasePrice: { gt: 0 },
      });
    }
    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    if (purchaseStatus && purchaseStatus.trim().length > 0) {
      const requested = purchaseStatus
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof PurchaseStatus => Object.hasOwn(PurchaseStatus, s));
      if (requested.length > 0) {
        where.purchaseStatus = { in: requested };
      }
    }

    const oldPhones = await prisma.oldPhone.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        imei: true,
        brand: true,
        model: true,
        color: true,
        storage: true,
        ram: true,
        condition: true,
        purchaseStatus: true,
        isPurchased: true,
        finalPurchasePrice: true,
        basePrice: true,
        createdAt: true,
        updatedAt: true,
        store: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
    });

    const rows = oldPhones.map((item) => ({
      basePrice: item.basePrice ?? '',
      brand: item.brand,
      color: item.color ?? '',
      condition: item.condition ?? '',
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
      customerId: item.customer?.id ?? '',
      customerName: item.customer?.name ?? '',
      finalPurchasePrice: item.finalPurchasePrice ?? '',
      imei: item.imei ?? '',
      isPurchased: item.isPurchased,
      model: item.model,
      oldPhoneId: item.id,
      purchaseStatus: item.purchaseStatus,
      ram: item.ram ?? '',
      storage: item.storage ?? '',
      storeId: item.store?.id ?? '',
      storeName: item.store?.name ?? '',
      updatedAt: item.updatedAt ? new Date(item.updatedAt).toISOString() : '',
    }));

    const payload = buildExportPayload(rows, format, 'old-phones-export');
    res.status(200).json({ message: 'Old phones exported successfully', data: payload });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const exportPurchasedOldPhones = async (req: Request, res: Response): Promise<void> => {
  req.body = {
    ...req.body,
    isPurchased: 'true',
  };
  await exportOldPhones(req, res);
};

export const getOldPhoneById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const oldPhone = await prisma.oldPhone.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        imei: true,
        brand: true,
        model: true,
        color: true,
        storage: true,
        ram: true,
        condition: true,
        photos: true,
        cashifyForm1: true,
        cashifyForm2: true,
        cashifyForm3: true,
        cashifyForm4: true,
        cashifyPrice: true,
        accessories: true,
        basePrice: true,
        pricingMin: true,
        pricingMax: true,
        finalPurchasePrice: true,
        purchaseReceipt: true,
        paymentProof: true,
        purchaseStatus: true,
        isPurchased: true,
        purchasedAt: true,
        createdAt: true,
        updatedAt: true,
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        boughtBy: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
    });

    if (!oldPhone) {
      res.status(404).json({ message: 'Old phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, oldPhone.store?.id)) return;

    const signedOldPhone = {
      ...oldPhone,
      purchaseReceipt: await resolveMediaReference(
        oldPhone.purchaseReceipt,
        'old-phone-documents',
        3600
      ),
      paymentProof: await resolveMediaReference(oldPhone.paymentProof, 'old-phone-documents', 3600),
    };

    res.status(200).json({ message: 'Old phone retrieved successfully', oldPhone: signedOldPhone });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getLiveStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.query as { storeId?: string };

    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const baseWhere: Prisma.OldPhoneWhereInput = { isActive: true };
    if (scope.storeId !== undefined) {
      baseWhere.storeId = scope.storeId;
      const store = await prisma.store.findUnique({
        where: { id: scope.storeId, isActive: true },
      });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    const [
      totalOldPhones,
      purchasedOldPhones,
      pendingOldPhones,
      approvedOldPhones,
      totalValue,
      brandCounts,
    ] = await Promise.all([
      prisma.oldPhone.count({ where: baseWhere }),
      prisma.oldPhone.count({ where: { ...baseWhere, isPurchased: true } }),
      prisma.oldPhone.count({ where: { ...baseWhere, purchaseStatus: PurchaseStatus.PENDING } }),
      prisma.oldPhone.count({ where: { ...baseWhere, purchaseStatus: PurchaseStatus.APPROVED } }),
      prisma.oldPhone.aggregate({
        where: { ...baseWhere, isPurchased: true },
        _sum: { finalPurchasePrice: true },
      }),
      prisma.oldPhone.groupBy({
        by: ['brand'],
        where: baseWhere,
        _count: { _all: true },
      }),
    ]);

    const brands = brandCounts.reduce(
      (acc, item) => {
        acc[item.brand] = item._count._all;
        return acc;
      },
      {} as Record<string, number>
    );

    res.status(200).json({
      message: 'Live old phone status retrieved successfully',
      totalOldPhones,
      purchasedOldPhones,
      pendingOldPhones,
      approvedOldPhones,
      totalValue: totalValue._sum?.finalPurchasePrice || 0,
      brands,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getOldPhonesByBrand = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      brand,
      storeId,
      page = '1',
      limit = '15',
    } = req.query as {
      brand?: string;
      storeId?: string;
      page?: string;
      limit?: string;
    };

    const { page: pageNum, limit: limitNum, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    // Base filter – only active phones
    const baseWhere: Prisma.OldPhoneWhereInput = { isActive: true };
    if (scope.storeId !== undefined) {
      baseWhere.storeId = scope.storeId;
    }

    // ---------- CASE 1: No brand → group by brand ----------
    if (!brand) {
      // 1. Get brand counts + total phones
      const [brandGroups, total] = await Promise.all([
        prisma.oldPhone.groupBy({
          by: ['brand'],
          where: baseWhere,
          _count: { _all: true },
        }),
        prisma.oldPhone.count({ where: baseWhere }),
      ]);

      // 2. Fetch phones for each brand (with pagination per brand)
      const brands = await Promise.all(
        brandGroups.map(async (g) => {
          const phones = await prisma.oldPhone.findMany({
            where: { ...baseWhere, brand: g.brand },
            skip,
            take: limitNum,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              imei: true,
              brand: true,
              model: true,
              color: true,
              storage: true,
              ram: true,
              condition: true,
              purchaseStatus: true,
              isPurchased: true,
              finalPurchasePrice: true,
              createdAt: true,
              store: { select: { id: true, name: true } },
            },
          });

          return {
            brand: g.brand,
            count: g._count._all,
            phones,
          };
        })
      );

      // Sort brands alphabetically (optional)
      brands.sort((a, b) => a.brand.localeCompare(b.brand));

      res.status(200).json({
        message: 'Old phones grouped by brand',
        brands,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      });
      return;
    }

    // ---------- CASE 2: Specific brand ----------
    const where: Prisma.OldPhoneWhereInput = {
      ...baseWhere,
      brand: { contains: brand.trim(), mode: 'insensitive' },
    };

    const [phones, count] = await Promise.all([
      prisma.oldPhone.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          imei: true,
          brand: true,
          model: true,
          color: true,
          storage: true,
          ram: true,
          condition: true,
          purchaseStatus: true,
          isPurchased: true,
          finalPurchasePrice: true,
          createdAt: true,
          store: { select: { id: true, name: true } },
        },
      }),
      prisma.oldPhone.count({ where }),
    ]);

    res.status(200).json({
      message: `Old phones for brand "${brand}"`,
      brand: brand.trim(),
      count,
      phones,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(count / limitNum),
    });
  } catch (error) {
    console.error('getOldPhonesByBrand error:', error);
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};
