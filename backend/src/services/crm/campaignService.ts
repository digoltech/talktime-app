import { prisma } from '../../configs/database';
import { NotificationType } from '../../utils/constants';
import { sendPushForNotification } from '../../workers/notifications/pushService';

interface CreateCampaignInput {
  title: string;
  message: string;
  offerLink?: string;
  mediaUrl?: string;
  mediaType?: string;
  createdById: number;
  storeId?: number;
  templateId?: number;
}

type TemplateMediaType = 'image' | 'video' | 'document';
type TemplateHeaderType = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

const slugifyTemplateName = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .slice(0, 70) || 'campaign_template';

const normalizeTemplateMediaType = (value?: string | null): TemplateMediaType | undefined => {
  switch ((value || '').toLowerCase()) {
    case 'image':
      return 'image';
    case 'video':
      return 'video';
    case 'document':
      return 'document';
    default:
      return undefined;
  }
};

const resolveTemplateHeaderType = (
  mediaType?: TemplateMediaType
): TemplateHeaderType | undefined => {
  switch (mediaType) {
    case 'image':
      return 'IMAGE';
    case 'video':
      return 'VIDEO';
    case 'document':
      return 'DOCUMENT';
    default:
      return undefined;
  }
};

export async function createCampaignService(data: CreateCampaignInput) {
  return prisma.$transaction(async (tx) => {
    let messageTemplateId = data.templateId;
    let whatsappTemplateName: string | undefined;
    const normalizedMediaType = data.mediaUrl
      ? normalizeTemplateMediaType(data.mediaType)
      : undefined;

    if (messageTemplateId) {
      const existingTemplate = await tx.messageTemplate.findUnique({
        where: { id: messageTemplateId },
        select: {
          id: true,
          bodyContent: true,
          whatsappTemplateName: true,
          isActive: true,
          storeId: true,
        },
      });

      if (!existingTemplate || !existingTemplate.isActive) {
        throw new Error('Selected template not found');
      }

      if (existingTemplate.storeId && data.storeId && existingTemplate.storeId !== data.storeId) {
        throw new Error('Selected template does not belong to this store');
      }

      whatsappTemplateName = existingTemplate.whatsappTemplateName || undefined;
    } else {
      const baseName = slugifyTemplateName(data.title);
      const uniqueSuffix = Date.now().toString().slice(-6);
      const generatedName = `${baseName}_${uniqueSuffix}`.slice(0, 100);

      const createdTemplate = await tx.messageTemplate.create({
        data: {
          name: generatedName,
          displayName: data.title,
          type: 'WHATSAPP',
          category: 'MARKETING',
          language: 'en',
          headerType: resolveTemplateHeaderType(normalizedMediaType),
          bodyContent: data.message,
          mediaUrl: data.mediaUrl,
          mediaType: normalizedMediaType,
          storeId: data.storeId,
          createdById: data.createdById,
          whatsappStatus: 'DRAFT',
        },
        select: {
          id: true,
          whatsappTemplateName: true,
        },
      });

      messageTemplateId = createdTemplate.id;
      whatsappTemplateName = createdTemplate.whatsappTemplateName || undefined;
    }

    return tx.campaign.create({
      data: {
        title: data.title,
        message: data.message,
        offerLink: data.offerLink,
        mediaUrl: data.mediaUrl,
        mediaType: data.mediaType,
        createdById: data.createdById,
        storeId: data.storeId,
        messageTemplateId,
        ...(whatsappTemplateName ? { whatsappTemplateName } : {}),
      },
    });
  });
}

interface ListCampaignsQuery {
  page: number;
  limit: number;
  storeId?: number;
}

export async function listCampaignsService(query: ListCampaignsQuery) {
  const { page, limit, storeId } = query;
  const skip = (page - 1) * limit;

  const where = storeId ? { storeId } : {};

  const [campaigns, total] = await Promise.all([
    prisma.campaign.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
        _count: {
          select: { recipients: true },
        },
      },
    }),
    prisma.campaign.count({ where }),
  ]);

  return {
    campaigns,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getCampaignByIdService(id: number) {
  return prisma.campaign.findUnique({
    where: { id },
    include: {
      createdBy: {
        select: { id: true, name: true },
      },
      messageTemplate: {
        select: {
          id: true,
          name: true,
          displayName: true,
          whatsappStatus: true,
          whatsappTemplateName: true,
        },
      },
      recipients: {
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phoneNumber: true,
              city: true,
              preferredPaymentMethod: true,
              preferredPaymentBank: true,
              leads: {
                where: { isActive: true },
                orderBy: { createdAt: 'desc' },
                take: 3,
                select: {
                  id: true,
                  pipelineStage: true,
                  leadSource: true,
                  brand: true,
                  model: true,
                  color: true,
                  budgetMin: true,
                  budgetMax: true,
                },
              },
            },
          },
        },
        orderBy: { sentAt: 'desc' },
      },
    },
  });
}

interface UpdateCampaignInput {
  title?: string;
  message?: string;
  offerLink?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
}

export async function updateCampaignService(id: number, data: UpdateCampaignInput) {
  return prisma.campaign.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.message !== undefined && { message: data.message }),
      ...(data.offerLink !== undefined && { offerLink: data.offerLink }),
      ...(data.mediaUrl !== undefined && { mediaUrl: data.mediaUrl }),
      ...(data.mediaType !== undefined && { mediaType: data.mediaType }),
    },
    include: {
      createdBy: {
        select: { id: true, name: true },
      },
    },
  });
}

export async function addRecipientsService(campaignId: number, customerIds: number[]) {
  // Filter out customers already in the campaign
  const existingRecipients = await prisma.campaignRecipient.findMany({
    where: {
      campaignId,
      customerId: { in: customerIds },
    },
    select: { customerId: true },
  });

  const existingIds = new Set(existingRecipients.map((r) => r.customerId));
  const newCustomerIds = customerIds.filter((id) => !existingIds.has(id));

  if (newCustomerIds.length === 0) {
    return { added: 0 };
  }

  await prisma.campaignRecipient.createMany({
    data: newCustomerIds.map((customerId) => ({
      campaignId,
      customerId,
      status: 'PENDING',
    })),
  });

  return { added: newCustomerIds.length };
}

export async function sendCampaignService(campaignId: number, userId: number) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      recipients: {
        where: { status: 'PENDING' },
        include: {
          customer: true,
        },
      },
    },
  });

  if (!campaign) {
    throw new Error('Campaign not found');
  }

  if (campaign.status !== 'DRAFT' && campaign.status !== 'SCHEDULED') {
    throw new Error(`Campaign is already ${campaign.status}`);
  }

  if (campaign.recipients.length === 0) {
    throw new Error('Campaign has no recipients');
  }

  const now = new Date();

  // Update all pending recipients to SENT
  await prisma.$transaction(async (tx) => {
    // Update recipient statuses
    await tx.campaignRecipient.updateMany({
      where: {
        campaignId,
        status: 'PENDING',
      },
      data: {
        deliveryStatus: 'SENT',
        status: 'SENT',
        sentAt: now,
      },
    });

    // Update campaign sent count
    await tx.campaign.update({
      where: { id: campaignId },
      data: {
        sentAt: now,
        status: 'SENT',
        sentToCount: { increment: campaign.recipients.length },
      },
    });

    // Log activity for each recipient
    for (const recipient of campaign.recipients) {
      await tx.customerActivity.create({
        data: {
          customerId: recipient.customerId,
          activityType: 'CAMPAIGN_RECEIVED',
          entity: 'Campaign',
          entityId: campaignId,
          description: `Received campaign: ${campaign.title}`,
        },
      });
    }

    // Create notification for the campaign creator
    await tx.notification.create({
      data: {
        userId,
        title: 'Campaign Sent',
        message: `Campaign "${campaign.title}" sent to ${campaign.recipients.length} customers`,
        type: NotificationType.SALE_COMPLETED, // Using existing type, could add CAMPAIGN_SENT
        entity: 'Campaign',
        entityId: campaignId,
      },
    });
  });

  // Trigger push notification to creator
  sendPushForNotification(userId).catch((err) => {
    console.error(`Failed to send push for campaign ${campaignId}:`, err);
  });

  return {
    sentCount: campaign.recipients.length,
  };
}

export async function deleteCampaignService(id: number) {
  // Delete recipients first, then campaign
  await prisma.$transaction([
    prisma.campaignRecipient.deleteMany({
      where: { campaignId: id },
    }),
    prisma.campaign.delete({
      where: { id },
    }),
  ]);
}
