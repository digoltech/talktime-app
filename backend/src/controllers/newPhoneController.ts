/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma, InventoryType, TaskPriority } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { withSpan } from '../observability/tracer';
import { createAdminTask } from '../services/adminTaskService';
import { logActivity } from '../services/auditService';
import {
  ensureRecordStoreAccess,
  parsePagination,
  resolveScopedStoreId,
} from '../utils/accessScope';
import { buildExportPayload } from '../utils/exportFile';
import { getUpdatedFields } from '../utils/getUpdatedFields';
import { notify } from '../workers/notifications/notificationFactory';

const PHONE_TRANSACTION_OPTIONS = { maxWait: 10000, timeout: 20000 };

export const addNewPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      brand,
      model,
      baseRam,
      baseStorage,
      baseColor,
      basePrice,
      basePhoto,
      discountId: existingDiscountId,
      storeId,
      phoneLink,
      spec,
      discount,
      variants,
    } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const storeScope = resolveScopedStoreId(req, res, storeId);
    if (!storeScope.allowed || storeScope.storeId === undefined) {
      if (storeScope.allowed) {
        res.status(400).json({ message: 'storeId is required' });
      }
      return;
    }

    const store = await prisma.store.findUnique({
      where: { id: storeScope.storeId, isActive: true },
    });
    if (!store) {
      res.status(400).json({ message: 'Invalid or inactive store ID' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId, isActive: true } });
    if (!user) {
      res.status(400).json({ message: 'Invalid or inactive user' });
      return;
    }

    if (spec) {
      if (spec.ram && !spec.ram.includes(baseRam)) {
        res.status(400).json({ message: 'Base RAM must be one of the values in spec.ram' });
        return;
      }
      if (spec.storage && !spec.storage.includes(baseStorage)) {
        res.status(400).json({ message: 'Base Storage must be one of the values in spec.storage' });
        return;
      }
      if (spec.colors && !spec.colors.includes(baseColor)) {
        res.status(400).json({ message: 'Base Color must be one of the values in spec.colors' });
        return;
      }
    }

    let discountId: number | undefined;

    if (existingDiscountId !== undefined && existingDiscountId !== null) {
      const existingDiscount = await prisma.discount.findUnique({
        where: { id: existingDiscountId },
      });
      if (!existingDiscount || !existingDiscount.applicableTo.includes(InventoryType.NEW_PHONE)) {
        res.status(400).json({ message: 'Invalid discount ID' });
        return;
      }
      discountId = existingDiscount.id;
    }

    if (discount) {
      const {
        discountType,
        discountCardType,
        discountDuration,
        companyDiscount,
        shopDiscount,
        applicableTo = [InventoryType.NEW_PHONE],
      } = discount;

      if (
        !discountType ||
        companyDiscount === undefined ||
        companyDiscount === null ||
        shopDiscount === undefined ||
        shopDiscount === null
      ) {
        res
          .status(400)
          .json({ message: 'Discount type, company discount, and shop discount are required' });
        return;
      }

      if (!applicableTo.includes(InventoryType.NEW_PHONE)) {
        res.status(400).json({ message: 'Discount must apply to NEW_PHONE' });
        return;
      }

      const newDiscount = await prisma.discount.create({
        data: {
          discountType,
          discountCardType,
          discountDuration,
          companyDiscount,
          shopDiscount,
          applicableTo,
        },
      });

      discountId = newDiscount.id;
    }

    const totalStock = variants
      ? variants.reduce((sum: number, variant: any) => sum + (variant.stock || 0), 0)
      : 0;

    const newPhone = await prisma.newPhone.create({
      data: {
        brand,
        model,
        baseRam,
        baseStorage,
        baseColor,
        basePrice,
        basePhoto,
        discountId,
        totalStock,
        availability: totalStock > 0,
        storeId,
        phoneLink,
        addedById: userId,
        spec: spec ? { create: spec } : undefined,
        variants: variants
          ? {
              create: variants.map((variant: any) => ({
                ram: variant.ram,
                storage: variant.storage,
                color: variant.color,
                price: variant.price,
                stock: variant.stock,
                stockThreshold: variant.stockThreshold,
                isBase: variant.isBase || false,
                discountId: variant.discountId,
                isActive: true,
              })),
            }
          : undefined,
      },
      include: {
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        spec: true,
        variants: true,
      },
    });

    if (variants) {
      const baseVariant = variants.find((v: any) => v.isBase);
      if (baseVariant) {
        const createdBaseVariant = newPhone.variants.find(
          (v) =>
            v.ram === baseVariant.ram &&
            v.storage === baseVariant.storage &&
            v.color === baseVariant.color
        );
        if (createdBaseVariant) {
          await prisma.newPhone.update({
            where: { id: newPhone.id },
            data: { baseVariantId: createdBaseVariant.id },
          });
        }
      }
    }

    // 🔔 Notify admins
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
      title: 'New phone added',
      message: `${newPhone.brand} ${newPhone.model} added to inventory`,
      type: 'NEW_PHONE_ADDED' as any, // Using safe cast if type missing or string
      entity: 'NewPhone',
      entityId: newPhone.id,
    });

    // Create Admin Task
    await createAdminTask({
      title: 'New Inventory Added',
      description: `New Phone ${newPhone.brand} ${newPhone.model} added by ${user.name}.`,
      priority: TaskPriority.MEDIUM,
      storeId,
      createdById: userId,
      relatedEntity: 'NEW_PHONE',
      relatedId: newPhone.id,
    });

    await logActivity({
      action: 'INVENTORY_ADDED',
      entity: 'NewPhone',
      entityId: newPhone.id,
      userId: userId,
      storeId: storeId,
      priority: TaskPriority.MEDIUM,
      details: { brand, model, totalStock },
    });

    res.status(201).json({
      message: 'New phone added successfully',
      newPhone: {
        id: newPhone.id,
        brand: newPhone.brand,
        model: newPhone.model,
        store: newPhone.store,
        addedBy: newPhone.addedBy,
        discountId: newPhone.discountId,
        totalStock: newPhone.totalStock,
        variants: newPhone.variants,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const updateNewPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      brand,
      model,
      baseRam,
      baseStorage,
      baseColor,
      basePrice,
      basePhoto,
      discountId,
      storeId,
      phoneLink,
      availability,
      spec,
      variants,
      baseVariantId,
    } = req.body;

    const phoneId = Number(id);

    const newPhone = await prisma.newPhone.findUnique({
      where: { id: phoneId },
      include: { spec: true, variants: true },
    });

    if (!newPhone) {
      res.status(404).json({ message: 'New phone not found' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, newPhone.storeId)) return;

    const existingVariantIds = variants
      ? variants
          .map((variant: any) => (variant.id ? Number(variant.id) : null))
          .filter((id: number | null): id is number => id !== null)
      : [];

    // Run independent pre-transaction validations concurrently so we do not hold DB locks during reads.
    const [storeCheck, discountCheck, baseVariantCheck, matchedVariantsCheck] = await Promise.all([
      storeId !== undefined
        ? prisma.store.findUnique({ where: { id: storeId, isActive: true } })
        : Promise.resolve(undefined),
      discountId !== undefined && discountId !== null
        ? prisma.discount.findUnique({ where: { id: discountId } })
        : Promise.resolve(undefined),
      baseVariantId !== undefined
        ? prisma.phoneVariant.findUnique({ where: { id: baseVariantId } })
        : Promise.resolve(undefined),
      existingVariantIds.length > 0
        ? prisma.phoneVariant.findMany({
            where: {
              id: { in: existingVariantIds },
              newPhoneId: phoneId,
            },
            select: { id: true },
          })
        : Promise.resolve(undefined),
    ]);

    if (storeId !== undefined && !storeCheck) {
      res.status(400).json({ message: 'Invalid or inactive store ID' });
      return;
    }

    if (
      discountId !== undefined &&
      discountId !== null &&
      (!discountCheck || !discountCheck.applicableTo.includes(InventoryType.NEW_PHONE))
    ) {
      res.status(400).json({ message: 'Invalid discount ID' });
      return;
    }

    if (
      baseVariantId !== undefined &&
      (!baseVariantCheck || baseVariantCheck.newPhoneId !== phoneId)
    ) {
      res.status(400).json({ message: 'Invalid base variant ID' });
      return;
    }

    if (spec) {
      if (spec.ram && baseRam && !spec.ram.includes(baseRam)) {
        res.status(400).json({ message: 'Base RAM must be one of the values in spec.ram' });
        return;
      }
      if (spec.storage && baseStorage && !spec.storage.includes(baseStorage)) {
        res.status(400).json({ message: 'Base Storage must be one of the values in spec.storage' });
        return;
      }
      if (spec.colors && baseColor && !spec.colors.includes(baseColor)) {
        res.status(400).json({ message: 'Base Color must be one of the values in spec.colors' });
        return;
      }
    }

    if (
      existingVariantIds.length > 0 &&
      (!matchedVariantsCheck || matchedVariantsCheck.length !== existingVariantIds.length)
    ) {
      res.status(400).json({ message: 'One or more variants do not belong to this phone' });
      return;
    }

    const originalInput = {
      brand: newPhone.brand,
      model: newPhone.model,
      baseRam: newPhone.baseRam,
      baseStorage: newPhone.baseStorage,
      baseColor: newPhone.baseColor,
      basePrice: newPhone.basePrice,
      basePhoto: newPhone.basePhoto,
      discountId: newPhone.discountId,
      totalStock: newPhone.totalStock,
      availability: newPhone.availability,
      storeId: newPhone.storeId,
      phoneLink: newPhone.phoneLink,
      baseVariantId: newPhone.baseVariantId,
    };

    const newInput: Record<string, any> = {};
    if (brand !== undefined) newInput.brand = brand;
    if (model !== undefined) newInput.model = model;
    if (baseRam !== undefined) newInput.baseRam = baseRam;
    if (baseStorage !== undefined) newInput.baseStorage = baseStorage;
    if (baseColor !== undefined) newInput.baseColor = baseColor;
    if (basePrice !== undefined) newInput.basePrice = basePrice;
    if (basePhoto !== undefined) newInput.basePhoto = basePhoto ?? null;
    if (discountId !== undefined) newInput.discountId = discountId ?? null;
    if (storeId !== undefined) newInput.storeId = storeId;
    if (phoneLink !== undefined) newInput.phoneLink = phoneLink;
    if (baseVariantId !== undefined) newInput.baseVariantId = baseVariantId ?? null;

    let derivedTotalStock = originalInput.totalStock;
    let derivedAvailability =
      availability !== undefined ? availability : originalInput.availability;
    let resolvedBaseVariantId =
      baseVariantId !== undefined ? (baseVariantId ?? null) : originalInput.baseVariantId;

    const updatedPhoneId = await prisma.$transaction(async (tx) => {
      const updatedPhone = await tx.newPhone.update({
        where: { id: phoneId },
        data: {
          ...newInput,
          ...(availability !== undefined ? { availability } : {}),
          spec: spec
            ? {
                upsert: {
                  update: {
                    ram: spec.ram ?? undefined,
                    storage: spec.storage ?? undefined,
                    colors: spec.colors ?? undefined,
                    photos: spec.photos ?? undefined,
                    resolution: spec.resolution ?? undefined,
                    screenType: spec.screenType ?? undefined,
                    screenSize: spec.screenSize ?? undefined,
                    refreshRate: spec.refreshRate ?? undefined,
                    os: spec.os ?? undefined,
                    osVersion: spec.osVersion ?? undefined,
                    battery: spec.battery ?? undefined,
                    processor: spec.processor ?? undefined,
                    frontCamera: spec.frontCamera ?? undefined,
                    rearCamera: spec.rearCamera ?? undefined,
                    gamingPhone: spec.gamingPhone ?? undefined,
                    companyWarrantyPeriod: spec.companyWarrantyPeriod ?? undefined,
                    shopWarrantyPeriod: spec.shopWarrantyPeriod ?? undefined,
                    extraDetails: spec.extraDetails ?? undefined,
                  },
                  create: {
                    ram: spec.ram || [],
                    storage: spec.storage || [],
                    colors: spec.colors || [],
                    photos: spec.photos || [],
                    resolution: spec.resolution,
                    screenType: spec.screenType,
                    screenSize: spec.screenSize,
                    refreshRate: spec.refreshRate,
                    os: spec.os,
                    osVersion: spec.osVersion,
                    battery: spec.battery,
                    processor: spec.processor,
                    frontCamera: spec.frontCamera,
                    rearCamera: spec.rearCamera,
                    gamingPhone: spec.gamingPhone ?? false,
                    companyWarrantyPeriod: spec.companyWarrantyPeriod,
                    shopWarrantyPeriod: spec.shopWarrantyPeriod,
                    extraDetails: spec.extraDetails,
                  },
                },
              }
            : undefined,
        },
      });

      if (variants?.length) {
        await Promise.all(
          variants.map(async (variant: any) => {
            const variantData = {
              ram: variant.ram ?? undefined,
              storage: variant.storage ?? undefined,
              color: variant.color ?? undefined,
              price: variant.price ?? undefined,
              stock: variant.stock ?? undefined,
              stockThreshold: variant.stockThreshold ?? undefined,
              isBase: variant.isBase ?? undefined,
              discountId: variant.discountId === undefined ? undefined : variant.discountId,
              isActive: variant.isActive ?? true,
              newPhoneId: phoneId,
            };

            if (variant.id) {
              await tx.phoneVariant.update({
                where: { id: Number(variant.id) },
                data: variantData,
              });
            } else if (variant.isActive !== false) {
              await tx.phoneVariant.create({
                data: {
                  ram: variant.ram ?? '',
                  storage: variant.storage ?? '',
                  color: variant.color ?? '',
                  price: variant.price ?? 0,
                  stock: variant.stock ?? 0,
                  stockThreshold: variant.stockThreshold ?? 0,
                  isBase: variant.isBase ?? false,
                  discountId: variant.discountId === undefined ? undefined : variant.discountId,
                  isActive: true,
                  newPhoneId: phoneId,
                },
              });
            }
          })
        );

        const activeVariants = await tx.phoneVariant.findMany({
          where: { newPhoneId: phoneId, isActive: true },
          select: { id: true, stock: true, isBase: true },
        });

        derivedTotalStock = activeVariants.reduce(
          (sum, variant) => sum + Number(variant.stock || 0),
          0
        );
        derivedAvailability = availability !== undefined ? availability : derivedTotalStock > 0;

        if (baseVariantId === undefined) {
          resolvedBaseVariantId = activeVariants.find((variant) => variant.isBase)?.id ?? null;
        }

        await tx.newPhone.update({
          where: { id: phoneId },
          data: {
            availability: derivedAvailability,
            baseVariantId: resolvedBaseVariantId,
            totalStock: derivedTotalStock,
          },
        });
      }

      return updatedPhone.id;
    }, PHONE_TRANSACTION_OPTIONS);

    // Fetch joined details outside the write transaction so DB locks release immediately.
    const updatedNewPhone = await prisma.newPhone.findUniqueOrThrow({
      where: { id: updatedPhoneId },
      include: {
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        spec: true,
        variants: true,
      },
    });

    if (variants?.length) {
      newInput.totalStock = derivedTotalStock;
      newInput.availability = derivedAvailability;
      newInput.baseVariantId = resolvedBaseVariantId;
    } else if (availability !== undefined) {
      newInput.availability = availability;
    }

    const updatedFields = getUpdatedFields(originalInput, newInput);

    res.status(200).json({
      message: 'New phone updated successfully',
      updatedFields,
      newPhone: {
        id: updatedNewPhone.id,
        brand: updatedNewPhone.brand,
        model: updatedNewPhone.model,
        store: updatedNewPhone.store,
        addedBy: updatedNewPhone.addedBy,
        totalStock: updatedNewPhone.totalStock,
        variants: updatedNewPhone.variants,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const deleteNewPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const newPhone = await prisma.newPhone.findUnique({
      where: { id: Number(id) },
      include: { variants: true },
    });
    if (!newPhone) {
      res.status(404).json({ message: 'New phone not found' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, newPhone.storeId)) return;

    const associatedSale = await prisma.sale.count({
      where: {
        OR: [
          { inventoryType: 'NEW_PHONE', inventoryId: Number(id) },
          { phoneVariantId: { in: newPhone.variants.map((v) => v.id) } },
        ],
      },
    });
    if (associatedSale > 0) {
      res.status(400).json({ message: 'Cannot delete phone with associated sales requests' });
      return;
    }

    const associatedDiscount = await prisma.discountRequest.count({
      where: {
        OR: [
          { inventoryType: 'NEW_PHONE', inventoryId: Number(id) },
          { phoneVariantId: { in: newPhone.variants.map((v) => v.id) } },
        ],
      },
    });

    // delete discount requests also
    if (associatedDiscount > 0) {
      await prisma.discountRequest.deleteMany({
        where: {
          OR: [
            { inventoryType: 'NEW_PHONE', inventoryId: Number(id) },
            { phoneVariantId: { in: newPhone.variants.map((v) => v.id) } },
          ],
        },
      });
    }

    await prisma.$transaction([
      prisma.phoneVariant.updateMany({
        where: { newPhoneId: Number(id) },
        data: { isActive: false },
      }),
      prisma.newPhone.update({
        where: { id: Number(id) },
        data: { isActive: false },
      }),
    ]);

    res
      .status(200)
      .json({ message: `${newPhone.brand}-${newPhone.model} Phone deactivated successfully` });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllVariantsByPhoneId = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const phone = await prisma.newPhone.findUnique({
      where: { id: Number(id), isActive: true },
    });
    if (!phone) {
      res.status(404).json({ message: 'New phone not found or inactive' });
      return;
    }
    const variants = await prisma.phoneVariant.findMany({
      where: { newPhoneId: Number(id), isActive: true },
    });
    res.status(200).json({ variants });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const deleteVariant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    await prisma.phoneVariant.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    res.status(200).json({ message: 'Variant deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllNewPhone = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      search,
      brand,
      model,
      baseColor,
      baseStorage,
      baseRam,
      storeId,
      availability,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      brand?: string;
      model?: string;
      baseStorage?: string;
      baseRam?: string;
      baseColor?: string;
      storeId?: string;
      availability?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.NewPhoneWhereInput = {
      isActive: true,
    };
    if (search) {
      const keywords = search.trim().split(/\s+/);

      where.AND = keywords.map((word) => ({
        OR: [
          { brand: { contains: word, mode: 'insensitive' } },
          { model: { contains: word, mode: 'insensitive' } },
          { baseColor: { contains: word, mode: 'insensitive' } },
          { variants: { some: { color: { contains: word, mode: 'insensitive' } } } },
          { variants: { some: { storage: { contains: word, mode: 'insensitive' } } } },
          { variants: { some: { ram: { contains: word, mode: 'insensitive' } } } },
        ],
      }));
    }
    if (brand) {
      where.brand = { contains: brand, mode: Prisma.QueryMode.insensitive };
    }
    if (model) {
      where.model = { contains: model, mode: Prisma.QueryMode.insensitive };
    }
    if (baseColor) {
      where.baseColor = { contains: baseColor, mode: Prisma.QueryMode.insensitive };
    }
    if (baseStorage) {
      where.baseStorage = { contains: baseStorage, mode: Prisma.QueryMode.insensitive };
    }
    if (baseRam) {
      where.baseRam = { contains: baseRam, mode: Prisma.QueryMode.insensitive };
    }
    if (scope.storeId !== undefined) {
      where.storeId = scope.storeId;
    }
    if (availability) {
      where.availability = availability === 'true';
    }

    const [newPhones, total] = await withSpan(
      'controller.newPhone.listQuery',
      { limit: limitNumber, page: pageNumber },
      () =>
        Promise.all([
          prisma.newPhone.findMany({
            where,
            skip,
            take: limitNumber,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              brand: true,
              model: true,
              baseRam: true,
              baseStorage: true,
              baseColor: true,
              basePrice: true,
              basePhoto: true,
              totalStock: true,
              availability: true,
              phoneLink: true,
              createdAt: true,
              updatedAt: true,
              store: { select: { id: true, name: true } },
              addedBy: { select: { id: true, name: true } },
              discount: {
                select: {
                  id: true,
                  discountType: true,
                  discountCardType: true,
                  discountDuration: true,
                  companyDiscount: true,
                  shopDiscount: true,
                },
              },
              variants: {
                select: {
                  id: true,
                  ram: true,
                  storage: true,
                  color: true,
                  price: true,
                  stock: true,
                  stockThreshold: true,
                  isBase: true,
                  isActive: true,
                  discountId: true,
                },
              },
            },
          }),
          prisma.newPhone.count({ where }),
        ])
    );

    res.status(200).json({
      message: 'New phones retrieved successfully',
      newPhones,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const exportNewPhones = async (req: Request, res: Response): Promise<void> => {
  try {
    const { availability, baseColor, baseRam, baseStorage, brand, format, model, search, storeId } =
      req.body as {
        availability?: string;
        baseColor?: string;
        baseRam?: string;
        baseStorage?: string;
        brand?: string;
        format: 'csv' | 'xlsx' | 'json';
        model?: string;
        search?: string;
        storeId?: number;
      };
    const requesterStoreId = req.user?.role === 'ADMIN' ? null : (req.user?.storeId ?? null);

    if (req.user?.role !== 'ADMIN' && !requesterStoreId) {
      res.status(403).json({ message: 'A store assignment is required to export new phones' });
      return;
    }

    const where: Prisma.NewPhoneWhereInput = {
      isActive: true,
    };

    if (search) {
      const keywords = search.trim().split(/\s+/);
      where.AND = keywords.map((word) => ({
        OR: [
          { brand: { contains: word, mode: 'insensitive' } },
          { model: { contains: word, mode: 'insensitive' } },
          { baseColor: { contains: word, mode: 'insensitive' } },
          { variants: { some: { color: { contains: word, mode: 'insensitive' } } } },
          { variants: { some: { storage: { contains: word, mode: 'insensitive' } } } },
          { variants: { some: { ram: { contains: word, mode: 'insensitive' } } } },
        ],
      }));
    }
    if (brand) where.brand = { contains: brand, mode: Prisma.QueryMode.insensitive };
    if (model) where.model = { contains: model, mode: Prisma.QueryMode.insensitive };
    if (baseColor) where.baseColor = { contains: baseColor, mode: Prisma.QueryMode.insensitive };
    if (baseStorage)
      where.baseStorage = { contains: baseStorage, mode: Prisma.QueryMode.insensitive };
    if (baseRam) where.baseRam = { contains: baseRam, mode: Prisma.QueryMode.insensitive };
    if (requesterStoreId) {
      where.storeId = Number(requesterStoreId);
    } else if (storeId) {
      where.storeId = Number(storeId);
    }
    if (availability !== undefined && availability !== '')
      where.availability = availability === 'true';

    const newPhones = await prisma.newPhone.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        brand: true,
        model: true,
        baseRam: true,
        baseStorage: true,
        baseColor: true,
        basePrice: true,
        totalStock: true,
        availability: true,
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        createdAt: true,
        updatedAt: true,
      },
    });

    const rows = newPhones.map((item) => ({
      addedById: item.addedBy?.id ?? '',
      addedByName: item.addedBy?.name ?? '',
      availability: item.availability,
      baseColor: item.baseColor,
      basePrice: item.basePrice,
      baseRam: item.baseRam,
      baseStorage: item.baseStorage,
      brand: item.brand,
      createdAt: new Date(item.createdAt).toISOString(),
      model: item.model,
      phoneId: item.id,
      storeId: item.store?.id ?? '',
      storeName: item.store?.name ?? '',
      totalStock: item.totalStock,
      updatedAt: new Date(item.updatedAt).toISOString(),
    }));

    const payload = buildExportPayload(rows, format, 'new-phones-export');
    res.status(200).json({ message: 'New phones exported successfully', data: payload });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getNewPhoneById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const newPhone = await prisma.newPhone.findUnique({
      where: { id: Number(id), isActive: true },
      select: {
        id: true,
        brand: true,
        model: true,
        baseRam: true,
        baseStorage: true,
        baseColor: true,
        basePrice: true,
        discountId: true,
        basePhoto: true,
        totalStock: true,
        availability: true,
        phoneLink: true,
        baseVariantId: true,
        createdAt: true,
        updatedAt: true,
        store: { select: { id: true, name: true } },
        addedBy: { select: { id: true, name: true } },
        discount: {
          select: {
            id: true,
            discountType: true,
            discountCardType: true,
            discountDuration: true,
            companyDiscount: true,
            shopDiscount: true,
          },
        },
        spec: {
          select: {
            ram: true,
            storage: true,
            colors: true,
            photos: true,
            resolution: true,
            screenType: true,
            screenSize: true,
            refreshRate: true,
            os: true,
            osVersion: true,
            battery: true,
            processor: true,
            frontCamera: true,
            rearCamera: true,
            gamingPhone: true,
            companyWarrantyPeriod: true,
            shopWarrantyPeriod: true,
          },
        },
        variants: {
          select: {
            id: true,
            ram: true,
            storage: true,
            color: true,
            price: true,
            stock: true,
            stockThreshold: true,
            isBase: true,
            isActive: true,
            discountId: true,
          },
        },
      },
    });

    if (!newPhone) {
      res.status(404).json({ message: 'New phone not found or inactive' });
      return;
    }

    if (!ensureRecordStoreAccess(req, res, newPhone.store?.id)) return;

    res.status(200).json({ message: 'New phone retrieved successfully', newPhone });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getPhoneByStoreId = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.params;
    const {
      page = '1',
      limit = '15',
      search,
      brand,
      model,
      baseColor,
      availability,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      brand?: string;
      model?: string;
      baseColor?: string;
      availability?: string;
    };
    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.NewPhoneWhereInput = {
      storeId: scope.storeId ?? Number(storeId),
      isActive: true,
    };
    if (search) {
      where.OR = [
        { brand: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { model: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { variants: { some: { color: { contains: search, mode: 'insensitive' } } } },
      ];
    }
    if (brand) {
      where.brand = { contains: brand, mode: Prisma.QueryMode.insensitive };
    }
    if (model) {
      where.model = { contains: model, mode: Prisma.QueryMode.insensitive };
    }
    if (baseColor) {
      where.baseColor = { contains: baseColor, mode: Prisma.QueryMode.insensitive };
    }
    if (availability) {
      where.availability = availability === 'true';
    }

    const store = await prisma.store.findUnique({
      where: { id: where.storeId as number, isActive: true },
    });
    if (!store) {
      res.status(400).json({ message: 'Invalid or inactive store ID' });
      return;
    }

    const [newPhones, total] = await Promise.all([
      prisma.newPhone.findMany({
        where,
        skip,
        take: limitNumber,
        select: {
          id: true,
          brand: true,
          model: true,
          baseRam: true,
          baseStorage: true,
          baseColor: true,
          basePrice: true,
          basePhoto: true,
          totalStock: true,
          availability: true,
          phoneLink: true,
          createdAt: true,
          updatedAt: true,
          store: { select: { id: true, name: true } },
          addedBy: { select: { id: true, name: true } },
          discount: {
            select: {
              id: true,
              discountType: true,
              discountCardType: true,
              discountDuration: true,
              companyDiscount: true,
              shopDiscount: true,
            },
          },
          variants: {
            select: {
              id: true,
              ram: true,
              storage: true,
              color: true,
              price: true,
              stock: true,
              stockThreshold: true,
              isBase: true,
              isActive: true,
              discountId: true,
            },
          },
        },
      }),
      prisma.newPhone.count({ where }),
    ]);

    if (total === 0) {
      res.status(404).json({ message: `No phones found for store ID '${storeId}'` });
      return;
    }

    res.status(200).json({
      message: `Phones retrieved successfully for store ID '${storeId}'`,
      newPhones,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getLowStockAlerts = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      storeId,
      threshold,
    } = req.query as {
      page?: string;
      limit?: string;
      storeId?: string;
      threshold?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.NewPhoneWhereInput = {
      availability: true,
      isActive: true,
    };

    if (scope.storeId !== undefined) {
      where.storeId = scope.storeId;
      const store = await prisma.store.findUnique({
        where: { id: scope.storeId, isActive: true },
      });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    where.variants = {
      some: {
        stock: {
          lte: threshold ? Number(threshold) : prisma.phoneVariant.fields.stockThreshold || 2,
        },
        isActive: true,
      },
    };

    const [phones, total] = await Promise.all([
      prisma.newPhone.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { totalStock: 'asc' },
        select: {
          id: true,
          brand: true,
          model: true,
          baseRam: true,
          baseStorage: true,
          baseColor: true,
          basePrice: true,
          basePhoto: true,
          totalStock: true,
          phoneLink: true,
          createdAt: true,
          updatedAt: true,
          store: { select: { id: true, name: true } },
          discount: {
            select: {
              id: true,
              discountType: true,
              discountCardType: true,
              discountDuration: true,
              companyDiscount: true,
              shopDiscount: true,
            },
          },
          variants: {
            select: {
              id: true,
              ram: true,
              storage: true,
              color: true,
              price: true,
              stock: true,
              stockThreshold: true,
              isBase: true,
              isActive: true,
              discountId: true,
            },
          },
        },
      }),
      prisma.newPhone.count({ where }),
    ]);

    res.status(200).json({
      message: 'Low stock alerts retrieved successfully',
      phones,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getBrandCount = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId, availability } = req.query as {
      storeId?: string;
      availability?: string;
    };

    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.NewPhoneWhereInput = {
      isActive: true,
    };
    if (scope.storeId !== undefined) {
      where.storeId = scope.storeId;
      const store = await prisma.store.findUnique({
        where: { id: scope.storeId, isActive: true },
      });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }
    if (availability) {
      where.availability = availability === 'true';
    }

    const brandCounts = await prisma.newPhone.groupBy({
      by: ['brand'],
      where,
      _count: { _all: true },
    });

    const result = brandCounts.reduce(
      (acc, item) => {
        acc[item.brand] = item._count._all;
        return acc;
      },
      {} as Record<string, number>
    );

    res.status(200).json({
      message: 'Brand count retrieved successfully',
      brandCounts: result,
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getPhonesByBrand = async (req: Request, res: Response): Promise<void> => {
  try {
    const { brand } = req.params;
    const {
      page = '1',
      limit = '15',
      storeId,
      availability,
    } = req.query as {
      page?: string;
      limit?: string;
      storeId?: string;
      availability?: string;
    };

    const { page: pageNumber, limit: limitNumber, skip } = parsePagination(page, limit, 15, 100);
    const scope = resolveScopedStoreId(req, res, storeId);
    if (!scope.allowed) return;

    const where: Prisma.NewPhoneWhereInput = {
      brand: { equals: brand, mode: Prisma.QueryMode.insensitive },
      isActive: true,
    };

    if (scope.storeId !== undefined) {
      where.storeId = scope.storeId;
      const store = await prisma.store.findUnique({
        where: { id: scope.storeId, isActive: true },
      });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }
    if (availability) {
      where.availability = availability === 'true';
    }

    const [phones, total] = await Promise.all([
      prisma.newPhone.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          brand: true,
          model: true,
          baseRam: true,
          baseStorage: true,
          baseColor: true,
          basePrice: true,
          basePhoto: true,
          totalStock: true,
          availability: true,
          phoneLink: true,
          createdAt: true,
          updatedAt: true,
          store: { select: { id: true, name: true } },
          addedBy: { select: { id: true, name: true } },
          discount: {
            select: {
              id: true,
              discountType: true,
              discountCardType: true,
              discountDuration: true,
              companyDiscount: true,
              shopDiscount: true,
            },
          },
          variants: {
            select: {
              id: true,
              ram: true,
              storage: true,
              color: true,
              price: true,
              stock: true,
              stockThreshold: true,
              isBase: true,
              isActive: true,
              discountId: true,
            },
          },
        },
      }),
      prisma.newPhone.count({ where }),
    ]);

    if (total === 0) {
      res.status(404).json({ message: `No phones found for brand '${brand}'` });
      return;
    }

    res.status(200).json({
      message: `Phones retrieved successfully for brand '${brand}'`,
      phones,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getLiveStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.query as { storeId?: string };

    const baseWhere: Prisma.NewPhoneWhereInput = { isActive: true };
    if (storeId) {
      baseWhere.storeId = Number(storeId);
      const store = await prisma.store.findUnique({
        where: { id: Number(storeId), isActive: true },
      });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    const [totalPhones, availablePhones, totalStock, lowStockPhones, brandCounts, totalVariants] =
      await Promise.all([
        prisma.newPhone.count({ where: baseWhere }),
        prisma.newPhone.count({ where: { ...baseWhere, availability: true } }),
        prisma.newPhone.aggregate({
          where: baseWhere,
          _sum: { totalStock: true },
        }),
        prisma.newPhone.count({
          where: {
            ...baseWhere,
            variants: {
              some: {
                stock: { lte: 2 },
                isActive: true,
              },
            },
          },
        }),
        prisma.newPhone.groupBy({
          by: ['brand'],
          where: baseWhere,
          _count: { _all: true },
        }),
        prisma.phoneVariant.count({
          where: { isActive: true, newPhone: baseWhere },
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
      message: 'Live status retrieved successfully',
      totalPhones,
      availablePhones,
      totalStock: totalStock._sum?.totalStock || 0,
      lowStockPhones,
      totalVariants,
      brands,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};
