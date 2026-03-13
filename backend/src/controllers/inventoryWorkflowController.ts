import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { logActivity } from '../services/auditService';
import { badRequestResponse, createdResponse, errorResponse, notFoundResponse, successResponse, unauthorizedResponse } from '../utils/apiResponse';

const ensureInventoryAvailable = async (inventoryType: string, inventoryId: number, phoneVariantId?: number) => {
  if (inventoryType === 'NEW_PHONE') {
    if (phoneVariantId) {
      const variant = await prisma.phoneVariant.findFirst({ where: { id: phoneVariantId, isActive: true, stock: { gt: 0 } } });
      return !!variant;
    }
    const phone = await prisma.newPhone.findFirst({ where: { id: inventoryId, isActive: true, availability: true } });
    return !!phone;
  }
  if (inventoryType === 'OLD_PHONE') {
    const phone = await prisma.oldPhone.findFirst({ where: { id: inventoryId, isActive: true } });
    return !!phone;
  }
  const item = await prisma.otherInventory.findFirst({
    where: { id: inventoryId, isActive: true, availability: true, stock: { gt: 0 } },
  });
  return !!item;
};

export const createReservation = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;
    if (!userId || !storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const available = await ensureInventoryAvailable(req.body.inventoryType, req.body.inventoryId, req.body.phoneVariantId);
    if (!available) {
      badRequestResponse(res, 'Inventory is not available for reservation');
      return;
    }

    const existing = await prisma.inventoryReservation.findFirst({
      where: {
        inventoryType: req.body.inventoryType,
        inventoryId: req.body.inventoryId,
        phoneVariantId: req.body.phoneVariantId ?? null,
        status: 'ACTIVE',
        isActive: true,
      },
    });
    if (existing) {
      badRequestResponse(res, 'Inventory is already reserved');
      return;
    }

    const reservation = await prisma.inventoryReservation.create({
      data: {
        customerId: req.body.customerId,
        leadId: req.body.leadId,
        storeId,
        createdById: userId,
        inventoryType: req.body.inventoryType,
        inventoryId: req.body.inventoryId,
        phoneVariantId: req.body.phoneVariantId,
        reservedUntil: new Date(req.body.reservedUntil),
        note: req.body.note,
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
    });

    await logActivity({
      action: 'INVENTORY_RESERVED',
      entity: 'InventoryReservation',
      entityId: reservation.id,
      userId,
      storeId,
      details: { inventoryId: reservation.inventoryId, inventoryType: reservation.inventoryType, leadId: reservation.leadId },
    });

    createdResponse(res, reservation, 'Reservation created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to create reservation', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listReservations = async (req: Request, res: Response) => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const reservations = await prisma.inventoryReservation.findMany({
      where: {
        isActive: true,
        storeId,
        ...(req.query.leadId ? { leadId: Number(req.query.leadId) } : {}),
        ...(req.query.customerId ? { customerId: Number(req.query.customerId) } : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
      orderBy: { reservedUntil: 'asc' },
    });

    successResponse(res, { reservations }, 'Reservations loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load reservations', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateReservationStatus = async (req: Request, res: Response) => {
  try {
    const reservationId = Number(req.params.id);
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const reservation = await prisma.inventoryReservation.findFirst({ where: { id: reservationId, storeId, isActive: true } });
    if (!reservation) {
      notFoundResponse(res, 'Reservation not found');
      return;
    }

    const updated = await prisma.inventoryReservation.update({
      where: { id: reservationId },
      data: {
        status: req.body.status,
        convertedSaleId: req.body.convertedSaleId ?? reservation.convertedSaleId,
        isActive: req.body.status === 'ACTIVE',
      },
    });

    successResponse(res, updated, 'Reservation updated');
  } catch (error) {
    errorResponse(res, 'Failed to update reservation', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const createWaitlist = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;
    if (!userId || !storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const waitlist = await prisma.inventoryWaitlist.create({
      data: {
        customerId: req.body.customerId,
        leadId: req.body.leadId,
        storeId,
        createdById: userId,
        inventoryType: req.body.inventoryType,
        brand: req.body.brand,
        model: req.body.model,
        budgetMin: req.body.budgetMin,
        budgetMax: req.body.budgetMax,
        note: req.body.note,
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
    });

    await logActivity({
      action: 'WAITLIST_CREATED',
      entity: 'InventoryWaitlist',
      entityId: waitlist.id,
      userId,
      storeId,
      details: { leadId: waitlist.leadId, brand: waitlist.brand, model: waitlist.model },
    });

    createdResponse(res, waitlist, 'Waitlist entry created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to create waitlist', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listWaitlists = async (req: Request, res: Response) => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const waitlists = await prisma.inventoryWaitlist.findMany({
      where: {
        isActive: true,
        storeId,
        ...(req.query.leadId ? { leadId: Number(req.query.leadId) } : {}),
        ...(req.query.customerId ? { customerId: Number(req.query.customerId) } : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    successResponse(res, { waitlists }, 'Waitlist loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load waitlist', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateWaitlistStatus = async (req: Request, res: Response) => {
  try {
    const waitlistId = Number(req.params.id);
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const waitlist = await prisma.inventoryWaitlist.findFirst({ where: { id: waitlistId, storeId, isActive: true } });
    if (!waitlist) {
      notFoundResponse(res, 'Waitlist entry not found');
      return;
    }

    const updated = await prisma.inventoryWaitlist.update({
      where: { id: waitlistId },
      data: {
        status: req.body.status,
        matchedInventoryType: req.body.matchedInventoryType,
        matchedInventoryId: req.body.matchedInventoryId,
        matchedPhoneVariantId: req.body.matchedPhoneVariantId,
        matchedAt: req.body.status === 'MATCHED' || req.body.status === 'FULFILLED' ? new Date() : waitlist.matchedAt,
        isActive: !['CANCELLED', 'FULFILLED'].includes(req.body.status),
      },
    });

    successResponse(res, updated, 'Waitlist updated');
  } catch (error) {
    errorResponse(res, 'Failed to update waitlist', 500, 'INTERNAL_ERROR', error as Error);
  }
};
