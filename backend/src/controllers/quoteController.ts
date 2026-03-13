import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { logActivity } from '../services/auditService';
import { badRequestResponse, createdResponse, errorResponse, notFoundResponse, successResponse, unauthorizedResponse } from '../utils/apiResponse';

const buildQuoteNumber = () => `QT-${Date.now().toString().slice(-8)}`;

export const createQuote = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;
    if (!userId || !storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const quantity = Number(req.body.quantity || 1);
    const unitPrice = Number(req.body.unitPrice || 0);
    const discountAmount = Number(req.body.discountAmount || 0);
    const totalAmount = Math.max(unitPrice * quantity - discountAmount, 0);

    const quote = await prisma.quote.create({
      data: {
        quoteNumber: buildQuoteNumber(),
        customerId: req.body.customerId,
        leadId: req.body.leadId,
        saleId: req.body.saleId,
        storeId,
        createdById: userId,
        inventoryType: req.body.inventoryType,
        inventoryId: req.body.inventoryId,
        phoneVariantId: req.body.phoneVariantId,
        title: req.body.title,
        unitPrice,
        quantity,
        discountAmount,
        totalAmount,
        paymentMethod: req.body.paymentMethod,
        paymentLink: `https://pay.talktime.app/quotes/${Date.now().toString(36)}`,
        validUntil: req.body.validUntil ? new Date(req.body.validUntil) : null,
        notes: req.body.notes,
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
        lead: { select: { id: true } },
      },
    });

    await prisma.customerActivity.create({
      data: {
        customerId: quote.customerId,
        activityType: 'QUOTE_CREATED',
        entity: 'Quote',
        entityId: quote.id,
        description: `Quote ${quote.quoteNumber} created`,
      },
    });

    await logActivity({
      action: 'QUOTE_CREATED',
      entity: 'Quote',
      entityId: quote.id,
      userId,
      storeId,
      details: { leadId: quote.leadId, totalAmount: quote.totalAmount },
    });

    createdResponse(res, quote, 'Quote created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to create quote', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listQuotes = async (req: Request, res: Response) => {
  try {
    const storeId = req.user?.storeId;
    if (!storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const leadId = req.query.leadId ? Number(req.query.leadId) : undefined;
    const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;

    const quotes = await prisma.quote.findMany({
      where: {
        isActive: true,
        storeId,
        ...(leadId ? { leadId } : {}),
        ...(customerId ? { customerId } : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phoneNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    successResponse(res, { quotes }, 'Quotes loaded');
  } catch (error) {
    errorResponse(res, 'Failed to load quotes', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateQuoteStatus = async (req: Request, res: Response) => {
  try {
    const quoteId = Number(req.params.id);
    const userId = req.user?.id;
    const storeId = req.user?.storeId;
    if (!userId || !storeId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const quote = await prisma.quote.findFirst({ where: { id: quoteId, storeId, isActive: true } });
    if (!quote) {
      notFoundResponse(res, 'Quote not found');
      return;
    }

    const status = String(req.body.status);
    const now = new Date();
    const updated = await prisma.quote.update({
      where: { id: quoteId },
      data: {
        status,
        saleId: req.body.saleId ?? quote.saleId,
        sharedAt: status === 'SENT' ? now : quote.sharedAt,
        viewedAt: status === 'VIEWED' ? now : quote.viewedAt,
        acceptedAt: status === 'ACCEPTED' ? now : quote.acceptedAt,
        convertedAt: status === 'CONVERTED' ? now : quote.convertedAt,
      },
    });

    await prisma.customerActivity.create({
      data: {
        customerId: quote.customerId,
        activityType: 'QUOTE_STATUS_UPDATED',
        entity: 'Quote',
        entityId: quoteId,
        description: `Quote moved to ${status}`,
      },
    });

    await logActivity({
      action: 'QUOTE_STATUS_UPDATED',
      entity: 'Quote',
      entityId: quoteId,
      userId,
      storeId,
      details: { status },
    });

    successResponse(res, updated, 'Quote updated');
  } catch (error) {
    errorResponse(res, 'Failed to update quote', 500, 'INTERNAL_ERROR', error as Error);
  }
};
