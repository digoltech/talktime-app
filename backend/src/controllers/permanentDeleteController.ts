import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import {
  successResponse,
  notFoundResponse,
  errorResponse,
  forbiddenResponse,
} from '../utils/apiResponse';

type ModelName =
  | 'customer'
  | 'newPhone'
  | 'oldPhone'
  | 'otherInventory'
  | 'sale'
  | 'lead'
  | 'followUp'
  | 'campaign'
  | 'discountRequest'
  | 'user'
  | 'store'
  | 'task'
  | 'notification'
  | 'phoneVariant';

interface PermanentDeleteConfig {
  model: ModelName;
  displayName: string;
}

/**
 * Factory function to create a permanent delete handler for any model.
 * Only admins can permanently delete records.
 */
export const createPermanentDeleteHandler = (config: PermanentDeleteConfig) => {
  return async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const numericId = Number(id);

      if (isNaN(numericId)) {
        errorResponse(res, 'Invalid ID provided', 400, 'INVALID_ID');
        return;
      }

      // Check if user is admin (should also be enforced at route level)
      if (req.user?.role !== 'ADMIN') {
        forbiddenResponse(res, 'Only administrators can permanently delete records');
        return;
      }

      // Dynamic model access using type assertion for Prisma delegate
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const model = (prisma as Record<string, any>)[config.model];

      // Check if record exists
      const existing = await model.findUnique({
        where: { id: numericId },
      });

      if (!existing) {
        notFoundResponse(res, `${config.displayName} not found`);
        return;
      }

      // Permanently delete the record
      await model.delete({
        where: { id: numericId },
      });

      successResponse(res, { id: numericId }, `${config.displayName} permanently deleted`);
    } catch (error) {
      const errorMessage = (error as Error).message;

      // Handle foreign key constraint errors
      if (errorMessage.includes('Foreign key constraint')) {
        errorResponse(
          res,
          `Cannot delete ${config.displayName} as it has related records. Delete related records first.`,
          400,
          'FOREIGN_KEY_CONSTRAINT'
        );
        return;
      }

      console.error(`Error permanently deleting ${config.displayName}:`, error);
      errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
    }
  };
};

// Pre-configured permanent delete handlers for each model
export const permanentDeleteCustomer = createPermanentDeleteHandler({
  model: 'customer',
  displayName: 'Customer',
});

export const permanentDeleteNewPhone = createPermanentDeleteHandler({
  model: 'newPhone',
  displayName: 'New Phone',
});

export const permanentDeleteOldPhone = createPermanentDeleteHandler({
  model: 'oldPhone',
  displayName: 'Old Phone',
});

export const permanentDeleteOtherInventory = createPermanentDeleteHandler({
  model: 'otherInventory',
  displayName: 'Other Inventory',
});

export const permanentDeleteSale = createPermanentDeleteHandler({
  model: 'sale',
  displayName: 'Sale',
});

export const permanentDeleteLead = createPermanentDeleteHandler({
  model: 'lead',
  displayName: 'Lead',
});

export const permanentDeleteFollowUp = createPermanentDeleteHandler({
  model: 'followUp',
  displayName: 'Follow Up',
});

export const permanentDeleteCampaign = createPermanentDeleteHandler({
  model: 'campaign',
  displayName: 'Campaign',
});

export const permanentDeleteDiscountRequest = createPermanentDeleteHandler({
  model: 'discountRequest',
  displayName: 'Discount Request',
});

export const permanentDeleteUser = createPermanentDeleteHandler({
  model: 'user',
  displayName: 'User',
});

export const permanentDeleteStore = createPermanentDeleteHandler({
  model: 'store',
  displayName: 'Store',
});

export const permanentDeleteTask = createPermanentDeleteHandler({
  model: 'task',
  displayName: 'Task',
});

export const permanentDeleteNotification = createPermanentDeleteHandler({
  model: 'notification',
  displayName: 'Notification',
});

export const permanentDeletePhoneVariant = createPermanentDeleteHandler({
  model: 'phoneVariant',
  displayName: 'Phone Variant',
});
