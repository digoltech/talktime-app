/**
 * Offer Notification Service
 * Automatically creates and queues WhatsApp campaigns when new offers/discounts are created
 */

import { prisma } from '../../configs/database';

import {
  filterCustomers,
  type CustomerFilter,
} from './customerFilterService';

interface OfferNotificationConfig {
  offerId?: number;
  offerTitle: string;
  offerDescription: string;
  offerLink?: string;
  mediaUrl?: string;
  storeId: number;
  templateName: string; // Meta-approved WhatsApp template name
  templateParams?: Record<string, string>;
  customerFilter?: CustomerFilter; // Optional filter to target specific customers
  createdById: number;
}

interface OfferCampaignResult {
  campaignId: number;
  recipientCount: number;
  queuedCount: number;
}

/**
 * Create and queue an auto-notification campaign for a new offer
 */
export async function createOfferNotificationCampaign(
  config: OfferNotificationConfig
): Promise<OfferCampaignResult> {
  const {
    offerId,
    offerTitle,
    offerDescription,
    offerLink,
    mediaUrl,
    storeId,
    templateName,
    templateParams = {},
    customerFilter,
    createdById,
  } = config;

  // Create the campaign
  const campaign = await prisma.campaign.create({
    data: {
      title: `Auto: ${offerTitle}`,
      message: offerDescription,
      offerLink,
      mediaUrl,
      channel: 'WHATSAPP',
      status: 'DRAFT',
      whatsappTemplateName: templateName,
      filterCriteria: customerFilter as object ?? null,
      createdById,
      storeId,
    },
  });

  // Get target customers
  const filter: CustomerFilter = customerFilter ?? {
    storeIds: [storeId],
    hasPurchased: true, // Default to customers who have purchased before
  };

  const { customers } = await filterCustomers({
    ...filter,
    limit: 10000, // Max recipients
  });

  // Add recipients
  let recipientCount = 0;
  for (const customer of customers) {
    try {
      await prisma.campaignRecipient.create({
        data: {
          campaignId: campaign.id,
          customerId: customer.id,
          storeId,
          status: 'PENDING',
          deliveryStatus: 'PENDING',
        },
      });
      recipientCount++;
    } catch {
      // Skip duplicates
    }
  }

  // Queue messages for WhatsApp delivery
  let queuedCount = 0;
  for (const customer of customers) {
    // Build personalized template params
    const personalizedParams = {
      ...templateParams,
      customer_name: customer.name,
      offer_title: offerTitle,
      offer_description: offerDescription,
    };

    try {
      await prisma.whatsAppMessageLog.create({
        data: {
          campaignId: campaign.id,
          customerId: customer.id,
          storeId,
          phoneNumber: customer.phoneNumber,
          templateName,
          messageContent: JSON.stringify({ bodyParams: Object.values(personalizedParams) }),
          mediaUrl,
          status: 'PENDING',
          retryCount: 0,
        },
      });
      queuedCount++;
    } catch (error) {
      console.error(`Failed to queue message for customer ${customer.id}:`, error);
    }
  }

  // Update campaign status to SENDING
  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      status: 'SENDING',
      sentAt: new Date(),
    },
  });

  console.info(
    `📢 Offer notification campaign created: ${campaign.id} with ${recipientCount} recipients, ${queuedCount} messages queued`
  );

  return {
    campaignId: campaign.id,
    recipientCount,
    queuedCount,
  };
}

/**
 * Event handler for new offers
 * Call this when a new offer/discount is created
 */
export async function onNewOfferCreated(params: {
  offerTitle: string;
  offerDescription: string;
  offerLink?: string;
  mediaUrl?: string;
  storeId: number;
  createdById: number;
  templateName?: string;
  autoNotify?: boolean;
}): Promise<OfferCampaignResult | null> {
  const { autoNotify = true, templateName } = params;

  if (!autoNotify) {
    console.info('Auto-notification disabled for this offer');
    return null;
  }

  // Check if store has WhatsApp configured
  const store = await prisma.store.findUnique({
    where: { id: params.storeId },
    select: {
      id: true,
      name: true,
      whatsappPhoneNumberId: true,
      whatsappAccessToken: true,
    },
  });

  if (!store?.whatsappPhoneNumberId || !store?.whatsappAccessToken) {
    console.warn(`Store ${params.storeId} does not have WhatsApp configured. Skipping auto-notification.`);
    return null;
  }

  // Find an approved offer template
  let offerTemplateName = templateName;

  if (!offerTemplateName) {
    // Look for a default offer template
    const defaultTemplate = await prisma.messageTemplate.findFirst({
      where: {
        type: 'WHATSAPP',
        category: 'MARKETING',
        whatsappStatus: 'APPROVED',
        isActive: true,
        OR: [
          { storeId: params.storeId },
          { storeId: null }, // Global templates
        ],
        name: { contains: 'offer', mode: 'insensitive' },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!defaultTemplate?.whatsappTemplateName) {
      console.warn('No approved offer template found. Cannot send auto-notification.');
      return null;
    }

    offerTemplateName = defaultTemplate.whatsappTemplateName;
  }

  return createOfferNotificationCampaign({
    offerTitle: params.offerTitle,
    offerDescription: params.offerDescription,
    offerLink: params.offerLink,
    mediaUrl: params.mediaUrl,
    storeId: params.storeId,
    templateName: offerTemplateName,
    createdById: params.createdById,
  });
}

/**
 * Trigger offer notification via API
 * This can be called from a controller
 */
export async function triggerOfferNotification(params: {
  offerTitle: string;
  offerDescription: string;
  offerLink?: string;
  mediaUrl?: string;
  storeId: number;
  createdById: number;
  templateName: string;
  customerFilter?: CustomerFilter;
}): Promise<OfferCampaignResult> {
  return createOfferNotificationCampaign({
    ...params,
    templateParams: {
      offer_title: params.offerTitle,
      offer_description: params.offerDescription,
    },
  });
}

/**
 * Schedule an offer notification for future delivery
 */
export async function scheduleOfferNotification(params: {
  offerTitle: string;
  offerDescription: string;
  offerLink?: string;
  mediaUrl?: string;
  storeId: number;
  createdById: number;
  templateName: string;
  scheduledAt: Date;
  customerFilter?: CustomerFilter;
}): Promise<{ campaignId: number; scheduledAt: Date }> {
  const { scheduledAt, customerFilter, ...rest } = params;

  // Create campaign in SCHEDULED status
  const campaign = await prisma.campaign.create({
    data: {
      title: `Scheduled: ${params.offerTitle}`,
      message: params.offerDescription,
      offerLink: params.offerLink,
      mediaUrl: params.mediaUrl,
      channel: 'WHATSAPP',
      status: 'SCHEDULED',
      scheduledAt,
      whatsappTemplateName: params.templateName,
      filterCriteria: customerFilter as object ?? null,
      createdById: params.createdById,
      storeId: params.storeId,
    },
  });

  // Pre-populate recipients
  const filter: CustomerFilter = customerFilter ?? {
    storeIds: [params.storeId],
    hasPurchased: true,
  };

  const { customers } = await filterCustomers({
    ...filter,
    limit: 10000,
  });

  for (const customer of customers) {
    try {
      await prisma.campaignRecipient.create({
        data: {
          campaignId: campaign.id,
          customerId: customer.id,
          storeId: params.storeId,
          status: 'PENDING',
          deliveryStatus: 'PENDING',
        },
      });
    } catch {
      // Skip duplicates
    }
  }

  console.info(`📅 Scheduled offer notification: ${campaign.id} for ${scheduledAt.toISOString()}`);

  return {
    campaignId: campaign.id,
    scheduledAt,
  };
}
