import { CampaignStatus, type Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { enqueueBackgroundJob, runBackgroundQueueTick } from '../services/backgroundQueueService';
import {
  createCampaignService,
  listCampaignsService,
  getCampaignByIdService,
  updateCampaignService,
  addRecipientsService,
  sendCampaignService,
  deleteCampaignService,
} from '../services/crm/campaignService';
import {
  filterCustomers,
  previewFilterCount,
  getFilterOptions as getFilterOptionsService,
  addFilteredCustomersToCampaign,
  type CustomerFilter,
} from '../services/crm/customerFilterService';
import { processPendingMessages } from '../services/whatsappSimulatorService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  badRequestResponse,
  unauthorizedResponse,
  paginatedResponse,
} from '../utils/apiResponse';
import { buildExportPayload } from '../utils/exportFile';
import { checkWhatsAppConnectionForStore } from '../utils/whatsappConnection';
import { queueCampaignMessages } from '../workers/gupshup/gupshupDispatcher';

export const createCampaign = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const { title, message, offerLink, mediaUrl, mediaType, templateId } = req.body;

    const campaign = await createCampaignService({
      title,
      message,
      offerLink,
      mediaUrl,
      mediaType,
      createdById: userId,
      storeId: storeId ?? undefined,
      templateId,
    });

    createdResponse(res, campaign, 'Campaign created successfully');
  } catch (error) {
    if (
      (error as Error).message === 'Selected template not found' ||
      (error as Error).message === 'Selected template does not belong to this store'
    ) {
      badRequestResponse(res, (error as Error).message);
      return;
    }
    errorResponse(res, 'Failed to create campaign', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCampaigns = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 15);

    const result = await listCampaignsService({
      page,
      limit,
      storeId: storeId ?? undefined,
    });

    successResponse(res, result, 'Campaigns retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch campaigns', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCampaignById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    const campaign = await getCampaignByIdService(id);

    if (!campaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    // Calculate stats
    const sentCount = campaign.recipients.filter((r) => r.status === 'SENT').length;
    const pendingCount = campaign.recipients.filter((r) => r.status === 'PENDING').length;

    successResponse(
      res,
      {
        campaign,
        stats: {
          totalRecipients: campaign.recipients.length,
          sentCount,
          pendingCount,
        },
      },
      'Campaign retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to fetch campaign', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateCampaign = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { title, message, offerLink, mediaUrl, mediaType } = req.body;

    // Check if campaign exists
    const existingCampaign = await prisma.campaign.findUnique({
      where: { id },
    });

    if (!existingCampaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    const campaign = await updateCampaignService(id, {
      title,
      message,
      offerLink,
      mediaUrl,
      mediaType,
    });

    successResponse(res, campaign, 'Campaign updated successfully');
  } catch (error) {
    errorResponse(res, 'Failed to update campaign', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const addRecipientsToCampaign = async (req: Request, res: Response): Promise<void> => {
  try {
    const campaignId = Number(req.params.id);
    const { customerIds } = req.body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      badRequestResponse(res, 'customerIds must be a non-empty array');
      return;
    }

    // Verify campaign exists
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    const result = await addRecipientsService(campaignId, customerIds);

    successResponse(res, { added: result.added }, `${result.added} recipients added to campaign`);
  } catch (error) {
    errorResponse(res, 'Failed to add recipients', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const sendCampaign = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const campaignId = Number(req.params.id);

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const result = await sendCampaignService(campaignId, userId);

    successResponse(
      res,
      { sentCount: result.sentCount },
      `Campaign sent to ${result.sentCount} recipients`
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to send campaign';
    if (msg === 'Campaign not found') {
      notFoundResponse(res, 'Campaign not found');
      return;
    }
    if (msg === 'Campaign has no recipients' || msg.startsWith('Campaign is already ')) {
      badRequestResponse(res, msg);
      return;
    }
    errorResponse(res, msg || 'Failed to send campaign', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const deleteCampaign = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    const campaign = await prisma.campaign.findUnique({
      where: { id },
    });

    if (!campaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    await deleteCampaignService(id);

    successResponse(res, { id }, 'Campaign deleted successfully');
  } catch (error) {
    errorResponse(res, 'Failed to delete campaign', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Add recipients to campaign using filter criteria
 */
export const addFilteredRecipients = async (req: Request, res: Response): Promise<void> => {
  try {
    const campaignId = Number(req.params.id);
    const { filter, storeId } = req.body as { filter: CustomerFilter; storeId?: number };

    // Verify campaign exists
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    if (campaign.status !== 'DRAFT') {
      badRequestResponse(res, 'Can only add recipients to campaigns in DRAFT status');
      return;
    }

    const result = await addFilteredCustomersToCampaign(
      campaignId,
      filter,
      storeId ?? campaign.storeId ?? undefined
    );

    successResponse(
      res,
      {
        added: result.added,
        skipped: result.skipped,
        campaignId,
      },
      `${result.added} recipients added to campaign (${result.skipped} already existed)`
    );
  } catch (error) {
    errorResponse(res, 'Failed to add filtered recipients', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Preview filter results before adding to campaign
 */
export const previewFilter = async (req: Request, res: Response): Promise<void> => {
  try {
    const filter = req.body as CustomerFilter;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    // Get count
    const countResult = await previewFilterCount(filter);

    // Get sample customers
    const sampleResult = await filterCustomers({
      ...filter,
      limit,
      offset: (page - 1) * limit,
    });

    paginatedResponse(
      res,
      sampleResult.customers,
      {
        page,
        limit,
        total: countResult.count,
        totalPages: Math.ceil(countResult.count / limit),
      },
      `Found ${countResult.count} customers matching filter`
    );
  } catch (error) {
    errorResponse(res, 'Failed to preview filter', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Get distinct filter options (cities, states, tags, etc.)
 */
export const getFilterOptions = async (_req: Request, res: Response): Promise<void> => {
  try {
    const options = await getFilterOptionsService();

    successResponse(res, options, 'Filter options retrieved');
  } catch (error) {
    errorResponse(res, 'Failed to get filter options', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Send campaign via WhatsApp worker queue
 * This queues messages for async processing
 */
export const sendCampaignViaWhatsApp = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const storeId = req.user?.storeId;
    const campaignId = Number(req.params.id);

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    // Get campaign with template
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        messageTemplate: true,
        recipients: {
          where: {
            status: 'PENDING',
            isActive: true,
          },
          select: {
            customerId: true,
          },
        },
      },
    });

    if (!campaign) {
      notFoundResponse(res, 'Campaign not found');
      return;
    }

    if (campaign.status !== 'DRAFT' && campaign.status !== 'SCHEDULED') {
      badRequestResponse(res, `Campaign is already ${campaign.status}`);
      return;
    }

    if (campaign.recipients.length === 0) {
      badRequestResponse(res, 'Campaign has no recipients. Add recipients first.');
      return;
    }

    // Get template name
    const templateName =
      campaign.messageTemplate?.whatsappTemplateName || campaign.whatsappTemplateName;

    if (!templateName) {
      badRequestResponse(res, 'Campaign has no WhatsApp template. Assign a template first.');
      return;
    }

    // Queue messages for async processing
    const effectiveStoreId = campaign.storeId ?? storeId;
    if (!effectiveStoreId) {
      badRequestResponse(res, 'Store ID is required for WhatsApp campaigns');
      return;
    }

    const waStatus = await checkWhatsAppConnectionForStore(effectiveStoreId);
    if (!waStatus.connected) {
      errorResponse(
        res,
        waStatus.reason || 'WhatsApp is not connected for this store',
        503,
        waStatus.code || 'WHATSAPP_NOT_CONNECTED'
      );
      return;
    }

    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        status: 'SENDING',
      },
    });

    const queuedCount = await queueCampaignMessages(
      campaignId,
      templateName,
      {}, // Template params would come from campaign/template config
      effectiveStoreId
    );

    if (campaign.recipients.length > 0) {
      await prisma.customerActivity.createMany({
        data: campaign.recipients.map((recipient) => ({
          customerId: recipient.customerId,
          activityType: 'CAMPAIGN_WHATSAPP_QUEUED',
          entity: 'Campaign',
          entityId: campaignId,
          description: `Queued WhatsApp campaign: ${campaign.title}`,
        })),
      });
    }

    await enqueueBackgroundJob({
      jobType: 'DISPATCH_WHATSAPP',
      payload: { campaignId, queuedCount },
      queue: 'MESSAGES',
    }).catch(() => undefined);

    setImmediate(() => {
      void runBackgroundQueueTick({ maxJobs: 3, queue: 'MESSAGES' }).catch(() => {
        void processPendingMessages().catch((error) => {
          console.error(
            `Failed to process simulated WhatsApp messages for campaign ${campaignId}:`,
            error
          );
        });
      });
    });

    successResponse(
      res,
      {
        campaignId,
        queuedCount,
        status: 'SENDING',
        message: 'Campaign messages queued for simulated WhatsApp delivery',
      },
      `${queuedCount} messages queued for simulated WhatsApp delivery`
    );
  } catch (error) {
    errorResponse(
      res,
      'Failed to send campaign via WhatsApp',
      500,
      'INTERNAL_ERROR',
      error as Error
    );
  }
};

export const exportCampaigns = async (req: Request, res: Response): Promise<void> => {
  try {
    const { format, search, status, storeId } = req.body as {
      format: 'csv' | 'xlsx' | 'json';
      search?: string;
      status?: string;
      storeId?: number;
    };

    const scopedStoreId =
      req.user?.role === 'ADMIN' ? (storeId ? Number(storeId) : undefined) : req.user?.storeId;

    const selected = Object.values(CampaignStatus).find((value) => value === status);
    if (status && !selected) {
      badRequestResponse(res, 'Invalid campaign status');
      return;
    }
    const where: Prisma.CampaignWhereInput = {
      isActive: true,
      ...(scopedStoreId ? { storeId: Number(scopedStoreId) } : {}),
      ...(selected ? { status: selected } : {}),
    };

    if (search?.trim()) {
      where.OR = [
        { title: { contains: search.trim(), mode: 'insensitive' } },
        { message: { contains: search.trim(), mode: 'insensitive' } },
        {
          status: {
            in: Object.values(CampaignStatus).filter((value) =>
              value.toLowerCase().includes(search.trim().toLowerCase())
            ),
          },
        },
        { createdBy: { name: { contains: search.trim(), mode: 'insensitive' } } },
      ];
    }

    const campaigns = await prisma.campaign.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        message: true,
        status: true,
        sentToCount: true,
        deliveredCount: true,
        failedCount: true,
        readCount: true,
        scheduledAt: true,
        sentAt: true,
        createdAt: true,
        updatedAt: true,
        store: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    const rows = campaigns.map((item) => ({
      campaignId: item.id,
      title: item.title,
      message: item.message,
      status: item.status,
      sentToCount: item.sentToCount,
      deliveredCount: item.deliveredCount,
      failedCount: item.failedCount,
      readCount: item.readCount,
      scheduledAt: item.scheduledAt ? new Date(item.scheduledAt).toISOString() : '',
      sentAt: item.sentAt ? new Date(item.sentAt).toISOString() : '',
      storeId: item.store?.id ?? '',
      storeName: item.store?.name ?? '',
      createdById: item.createdBy?.id ?? '',
      createdByName: item.createdBy?.name ?? '',
      createdAt: new Date(item.createdAt).toISOString(),
      updatedAt: new Date(item.updatedAt).toISOString(),
    }));

    successResponse(
      res,
      buildExportPayload(rows, format, 'campaigns-export'),
      'Campaigns exported successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to export campaigns', 500, 'INTERNAL_ERROR', error as Error);
  }
};
