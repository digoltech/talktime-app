import { prisma } from '../../configs/database';
import { InventoryType } from '../../utils/constants';

import { customerService } from './customerService';
import { createAutoFollowUp } from './followUpService';
import { createLeadService } from './leadService';

interface ManualInquiryInput {
  name: string;
  phoneNumber: string;
  storeId: number;
  createdById: number;

  inventoryType?: keyof typeof InventoryType;
  inventoryId?: number;
  phoneVariantId?: number;

  brand?: string;
  model?: string;
  color?: string;
}

export const crmService = {
  async createManualInquiry(input: ManualInquiryInput) {
    // 1. Upsert customer
    const customer = await customerService.upsertByPhone({
      name: input.name,
      phoneNumber: input.phoneNumber,
    });

    // 2. Create lead
    const lead = await createLeadService({
      customerId: customer.id,
      inventoryType: input.inventoryType,
      inventoryId: input.inventoryId,
      phoneVariantId: input.phoneVariantId,
      brand: input.brand,
      model: input.model,
      color: input.color,
      storeId: input.storeId,
      createdById: input.createdById,
    });

    // Auto follow-up (T+1 day)
    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 1);

    await createAutoFollowUp({
      customerId: customer.id,
      leadId: lead.id,
      createdById: input.createdById,
      storeId: input.storeId,
      followUpDate,
      note: 'Initial inquiry follow-up',
      type: 'CALL',
    });

    // 3. Touch customer interaction timestamp
    await prisma.customer.update({
      where: { id: customer.id },
      data: { lastInteraction: new Date() },
    });

    return { customer, lead };
  },
};

export async function handlePostSaleCRM(customerId: number) {
  // 1. Mark active leads as WON
  await prisma.lead.updateMany({
    where: {
      customerId,
      status: 'PENDING',
    },
    data: {
      status: 'WON',
    },
  });

  // 2. Resolve pending follow-ups
  await prisma.followUp.updateMany({
    where: {
      customerId,
      status: 'PENDING',
    },
    data: {
      status: 'RESOLVED',
    },
  });

  // 3. Update customer last interaction
  await prisma.customer.update({
    where: { id: customerId },
    data: {
      lastInteraction: new Date(),
    },
  });

  // 4. Log activity (optional but powerful)
  await prisma.customerActivity.create({
    data: {
      customerId,
      activityType: 'SALE_COMPLETED',
      description: 'Customer completed a purchase',
    },
  });
}
