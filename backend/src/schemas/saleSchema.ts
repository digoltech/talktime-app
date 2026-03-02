import { z } from 'zod';

import { InventoryType, PaymentMethod, CardType, SaleStatus } from '../utils/constants';

const cardDetailsSchema = z
  .object({
    cardType: z.enum([
      CardType.VISA,
      CardType.MASTERCARD,
      CardType.AMEX,
      CardType.RUPAY,
      CardType.OTHER,
    ]),
    cardBank: z.string().max(100, 'Card bank name is too long').optional(),
    cardHolderName: z.string().max(100, 'Card holder name is too long').optional(),
    cardNumber: z.string().regex(/^\d{12}$/, 'Card number must be 12 digits'),
    expiryDate: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Invalid expiry date (MM/YY)'),
    cvv: z.string().regex(/^\d{3}$/, 'CVV must be 3 digits'),
  })
  .nullable()
  .optional();

export const createSaleBodySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  inventoryType: z.enum([
    InventoryType.NEW_PHONE,
    InventoryType.OLD_PHONE,
    InventoryType.OTHER_INVENTORY,
  ]),
  inventoryId: z.number().int().positive('Valid inventory ID is required'),
  phoneVariantId: z
    .number()
    .int()
    .positive('Valid phone variant ID is required')
    .nullable()
    .optional(),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]),
  discountId: z.number().int().positive('Valid discount ID is required').nullable().optional(),
  quantity: z.number().int().positive('Quantity must be positive').default(1),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
});

export const createOldPhoneSaleBodySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  inventoryId: z.number().int().positive('Valid inventory ID is required'),
  inventoryType: z.literal(InventoryType.OLD_PHONE).optional(),
  quantity: z.literal(1).optional(),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]),
  unitSalePrice: z.number().positive('unitSalePrice must be greater than 0'),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
});

export const bulkAddOldPhoneSalesBodySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
  items: z
    .array(
      z.object({
        inventoryId: z.number().int().positive('Valid inventory ID is required'),
        quantity: z.literal(1).optional(),
        unitSalePrice: z.number().positive('unitSalePrice must be greater than 0'),
      }),
    )
    .min(1, 'At least one item is required'),
});

export const createNewPhoneSaleBodySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  inventoryId: z.number().int().positive('Valid inventory ID is required'),
  inventoryType: z.literal(InventoryType.NEW_PHONE).optional(),
  phoneVariantId: z.number().int().positive('Valid phone variant ID is required').optional(),
  quantity: z.number().int().positive('Quantity must be positive').optional(),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]),
  discountId: z.number().int().positive('Valid discount ID is required').optional(),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
});

export const bulkAddNewPhoneSalesBodySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
  items: z
    .array(
      z.object({
        inventoryId: z.number().int().positive('Valid inventory ID is required'),
        phoneVariantId: z.number().int().positive('Valid phone variant ID is required').optional(),
        quantity: z.number().int().positive('Quantity must be positive').optional(),
        discountId: z.number().int().positive('Valid discount ID is required').optional(),
      }),
    )
    .min(1, 'At least one item is required'),
});

export const updateSaleBodySchema = z.object({
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]).optional(),
  cardDetails: cardDetailsSchema,
  upiId: z.string().max(100, 'UPI ID is too long').nullable().optional(),
  discountId: z.number().int().positive('Valid discount ID is required').nullable().optional(),
  quantity: z.number().int().positive('Quantity must be positive').optional(),
  status: z.enum([SaleStatus.COMPLETED, SaleStatus.PENDING, SaleStatus.CANCELLED]).optional(),
  phoneVariantId: z
    .number()
    .int()
    .positive('Valid phone variant ID is required')
    .nullable()
    .optional(),
});

export const saleParamsSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'ID must be a valid integer')
    .transform((value) => parseInt(value, 10)),
});

export const getSalesQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 15))
    .refine((val) => val >= 1 && val <= 100, { message: 'Limit must be between 1 and 100' }),
  customerId: z
    .string()
    .regex(/^\d+$/, 'Customer ID must be a valid integer')
    .transform((val) => parseInt(val, 10))
    .optional(),
  employeeId: z
    .string()
    .regex(/^\d+$/, 'Employee ID must be a valid integer')
    .transform((val) => parseInt(val, 10))
    .optional(),
  storeId: z
    .string()
    .regex(/^\d+$/, 'Store ID must be a valid integer')
    .transform((val) => parseInt(val, 10))
    .optional(),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]).optional(),
  inventoryType: z
    .enum([InventoryType.NEW_PHONE, InventoryType.OLD_PHONE, InventoryType.OTHER_INVENTORY])
    .optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format')
    .optional(),
  status: z.enum([SaleStatus.COMPLETED, SaleStatus.PENDING, SaleStatus.CANCELLED]).optional(),
  city: z.string().max(100, 'City name is too long').optional(),
  customerName: z.string().max(100, 'Customer name is too long').optional(),
  phoneNumber: z.string().max(20, 'Phone number is too long').optional(),
  brand: z.string().max(100, 'Brand name is too long').optional(),
  model: z.string().max(100, 'Model name is too long').optional(),
  brandModel: z.string().max(100, 'Brand/model search term is too long').optional(),
});

export const exportSalesSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  paymentMethod: z.enum([PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.CASH]).optional(),
  inventoryType: z
    .enum([InventoryType.NEW_PHONE, InventoryType.OLD_PHONE, InventoryType.OTHER_INVENTORY])
    .optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum([SaleStatus.COMPLETED, SaleStatus.PENDING, SaleStatus.CANCELLED]).optional(),
  customerName: z.string().max(100).optional(),
  phoneNumber: z.string().max(20).optional(),
  search: z.string().max(100).optional(),
  storeId: z.number().int().positive().optional(),
  employeeId: z.number().int().positive().optional(),
});
