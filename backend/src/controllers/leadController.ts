import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { createAutoFollowUp } from '../services/crm/followUpService';
import { createLeadService, listLeadsService } from '../services/crm/leadService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  badRequestResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';

export const createLead = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
    });

    if (!user || !user.storeId) {
      badRequestResponse(res, 'Invalid user or store not assigned');
      return;
    }

    const lead = await createLeadService({
      ...req.body,
      storeId: user.storeId,
      createdById: userId,
    });

    createdResponse(res, lead, 'Lead created successfully');

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 1);

    await createAutoFollowUp({
      customerId: lead.customerId,
      leadId: lead.id,
      storeId: user.storeId,
      createdById: userId,
      assignedToId: userId,
      followUpDate,
      note: 'Auto follow-up after lead creation',
    });
  } catch(error){
    errorResponse(res, 'Failed to create lead', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const listLeads = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = '1', limit = '15', status, preferredPaymentMethod, storeId, followUpDue, search } = req.query;

    const result = await listLeadsService({
      page: Number(page),
      limit: Number(limit),
      status: status as string,
      preferredPaymentMethod: preferredPaymentMethod as any,
      storeId: storeId ? Number(storeId) : undefined,
      followUpDue: followUpDue === 'true',
      search: search as string,
    });

    successResponse(res, result, 'Leads retrieved successfully');
  } catch(error){
    errorResponse(res, 'Failed to fetch leads', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getLeadById = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        customer: true,
        followUps: {
          orderBy: { followUpDate: 'desc' },
        },
        NewPhone: true,
        OtherInventory: true,
        phoneVariant: true,
      },
    });

    if (!lead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    successResponse(res, lead, 'Lead retrieved successfully');
  } catch(error){
    errorResponse(res, 'Failed to fetch lead', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const updateLeadStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const { status } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
    });

    if (!user || !user.storeId) {
      badRequestResponse(res, 'Invalid user or store not assigned');
      return;
    }

    const lead = await prisma.lead.update({
      where: { id: leadId },
      data: { status },
    });

    await prisma.customerActivity.create({
      data: {
        customerId: lead.customerId,
        activityType: 'LEAD_STATUS_UPDATED',
        entity: 'Lead',
        entityId: lead.id,
        description: `Lead status changed to ${status}`,
      },
    });

    if (status === 'INTERESTED') {
      const date = new Date();
      date.setDate(date.getDate() + 1);

      await createAutoFollowUp({
        customerId: lead.customerId,
        leadId: lead.id,
        storeId: user.storeId,
        createdById: userId,
        assignedToId: userId,
        followUpDate: date,
        note: 'Interested lead follow-up',
      });
    }

    if (status === 'NEGOTIATION') {
      const date = new Date();
      date.setDate(date.getDate() + 2);

      await createAutoFollowUp({
        customerId: lead.customerId,
        leadId: lead.id,
        storeId: user.storeId,
        createdById: userId,
        assignedToId: userId,
        followUpDate: date,
        note: 'Negotiation follow-up',
      });
    }

    successResponse(res, lead, 'Lead status updated');
  } catch(error){
    errorResponse(res, 'Failed to update lead status', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const updateLeadFollowUp = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const { followUpDate, note } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    await prisma.$transaction([
      prisma.lead.update({
        where: { id: leadId },
        data: { nextFollowUp: new Date(followUpDate) },
      }),
      prisma.followUp.create({
        data: {
          customerId: lead.customerId,
          leadId,
          createdById: userId,
          assignedToId: userId,
          followUpDate: new Date(followUpDate),
          status: 'PENDING',
          note,
          storeId: 1, // derive from user if needed
        },
      }),
    ]);

    successResponse(res, null, 'Follow-up scheduled successfully');
  } catch(error){
    errorResponse(res, 'Failed to update follow-up', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

// delete lead
export const deleteLead = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    await prisma.lead.delete({
      where: { id: leadId },
    });
    successResponse(res, { id: leadId }, 'Lead deleted successfully');
  } catch(error){
    errorResponse(res, 'Failed to delete lead', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};
