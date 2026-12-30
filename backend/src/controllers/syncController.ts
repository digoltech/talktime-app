/* eslint-disable @typescript-eslint/no-explicit-any */
import { InventoryType } from '@prisma/client';
import axios from 'axios';
import { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { envConfig } from '../configs/env';
import { CircuitBreakerOpenError, getCircuitBreaker } from '../utils/circuitBreaker';

const { BILLING_API_URL } = envConfig;

if (!BILLING_API_URL) {
  throw new Error('BILLING_API_URL is not configured in envConfig');
}

const billingSyncBreaker = getCircuitBreaker('billing-sync-api', {
  callTimeoutMs: 10_000,
  failureThreshold: 3,
  resetTimeoutMs: 30_000,
});

// Retry logic protected by circuit breaker and HTTP timeout so failing upstream sync cannot stall the API.
const retryRequest = async (url: string, params: any, maxRetries = 3, delayMs = 1500) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await billingSyncBreaker.execute(async () =>
        axios.get(url, { params, timeout: 10_000 })
      );
      return response.data;
    } catch (error) {
      if (error instanceof CircuitBreakerOpenError) {
        throw error;
      }
      if (attempt === maxRetries || !(error instanceof Error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
  throw new Error('Max retries reached for API call');
};

export const syncInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const lastSynced = await prisma.rawInventory.findFirst({ orderBy: { updatedAt: 'desc' } });
    const updatedSince = lastSynced?.updatedAt?.toISOString() || new Date(0).toISOString();

    const inventoryData: any[] = (await retryRequest(BILLING_API_URL, { updatedSince })) as any[];

    await prisma.rawInventory.createMany({
      data: inventoryData.map((item: any) => ({
        branchMRPID: item.BRANCH_MRP_ID,
        itemID: item.ITEM_ID,
        itemCode: item.ITEM_CODE,
        itemName: item.ITEM_NM,
        mrpRef: item.MRP_REF,
        branchRef: item.BRANCH_REF_ID,
        branchName: item.BRANCH_NM,
        gstRate: item.GST_RATE,
        brand: item.BRAND,
        category: item.CATEGORY,
        features: item.FEATURE,
        currentStock: Math.floor(item.STOCK_QTY || 0),
        updatedAt: new Date(item.updatedAt || Date.now()),
      })),
      skipDuplicates: true,
    });

    const rawItems = await prisma.rawInventory.findMany({
      where: { updatedAt: { gte: new Date(updatedSince) } },
    });

    for (const rawItem of rawItems) {
      const storeId = await getStoreIdFromBranch(
        rawItem.branchRef?.toString() || null,
        rawItem.branchName || null
      );

      const [ram, color] = (rawItem.features || '').split(',').map((s) => s.trim());
      const parsedRam = ram || 'Unknown';
      const parsedStorage = 'Unknown';
      const parsedColor = color || 'Unknown';

      if (rawItem.category?.toUpperCase() === 'MOBILE' && storeId) {
        const existingPhone = await prisma.newPhone.findFirst({
          where: {
            brand: rawItem.brand || 'Unknown',
            model: rawItem.itemName || 'Unknown',
            storeId: storeId,
          },
        });

        if (!existingPhone) {
          const created = await prisma.newPhone.create({
            data: {
              brand: rawItem.brand || 'Unknown',
              model: rawItem.itemName || 'Unknown',
              baseRam: parsedRam,
              baseStorage: parsedStorage,
              baseColor: parsedColor,
              basePrice: rawItem.gstRate ? rawItem.gstRate * 1.1 : 0,
              totalStock: rawItem.currentStock || 0,
              availability: (rawItem.currentStock || 0) > 0,
              storeId: storeId,
              addedById: 1,
            },
          });

          await prisma.phoneVariant.create({
            data: {
              newPhoneId: created.id,
              ram: parsedRam,
              storage: parsedStorage,
              color: parsedColor,
              price: created.basePrice,
              stock: rawItem.currentStock || 0,
              stockThreshold: 2,
            },
          });
        } else {
          await prisma.newPhone.update({
            where: { id: existingPhone.id },
            data: {
              totalStock: rawItem.currentStock || 0,
              availability: (rawItem.currentStock || 0) > 0,
            },
          });

          const existingVariant = await prisma.phoneVariant.findFirst({
            where: {
              newPhoneId: existingPhone.id,
              ram: parsedRam,
              storage: parsedStorage,
              color: parsedColor,
            },
          });

          if (!existingVariant) {
            await prisma.phoneVariant.create({
              data: {
                newPhoneId: existingPhone.id,
                ram: parsedRam,
                storage: parsedStorage,
                color: parsedColor,
                price: existingPhone.basePrice,
                stock: rawItem.currentStock || 0,
                stockThreshold: 2,
              },
            });
          } else {
            await prisma.phoneVariant.update({
              where: { id: existingVariant.id },
              data: { stock: rawItem.currentStock || 0 },
            });
          }
        }
      } else {
        if (storeId) {
          const existingOther = await prisma.otherInventory.findFirst({
            where: {
              brand: rawItem.brand || 'Unknown',
              model: rawItem.itemName || 'Unknown',
              storeId: storeId,
            },
          });

          if (!existingOther) {
            await prisma.otherInventory.create({
              data: {
                type: 'OTHER_INVENTORY',
                brand: rawItem.brand || 'Unknown',
                model: rawItem.itemName || 'Unknown',
                basePrice: rawItem.gstRate ? rawItem.gstRate * 1.1 : 0,
                stock: rawItem.currentStock || 0,
                availability: (rawItem.currentStock || 0) > 0,
                storeId: storeId,
                addedById: 1,
              },
            });
          } else {
            await prisma.otherInventory.update({
              where: { id: existingOther.id },
              data: {
                stock: rawItem.currentStock || 0,
                availability: (rawItem.currentStock || 0) > 0,
              },
            });
          }
        }
      }
    }

    res.status(200).json({ message: 'Inventory synced successfully' });
  } catch (error) {
    console.error('Inventory sync error:', error);
    res.status(500).json({ message: 'Inventory sync failed', error: (error as Error).message });
  }
};

export const syncSales = async (req: Request, res: Response): Promise<void> => {
  try {
    const lastSynced = await prisma.rawSales.findFirst({ orderBy: { entryTime: 'desc' } });
    const updatedSince = lastSynced?.entryTime?.toISOString() || new Date(0).toISOString();

    const salesData: any[] = (await retryRequest(BILLING_API_URL, { updatedSince })) as any[];

    await prisma.rawSales.createMany({
      data: salesData.map((sale: any) => ({
        tranType: sale.TRAN_TYPE,
        entryTime: new Date(sale.ENTRY_TIME),
        branchMRPID: sale.BRANCH_MRP_ID,
        itemID: sale.ITEM_ID,
        itemCode: sale.ITEM_CODE,
        mrpRef: sale.MRP_REF,
        branchRef: sale.BRANCH_REF_ID,
        customerName: sale.CUST_NM,
        customerAddress: sale.CUST_ADDR,
        city: sale.CITY,
        gstin: sale.CUS_GSTIN,
        amount: sale.AMOUNT,
        gstAmount: sale.GST_AMOUNT,
        discountAmount: sale.DISCOUNT_AMT,
        billNetAmount: sale.BILL_NET_AMT,
        quantity: sale.quantity || 1,
        inventoryItemCode: sale.ITEM_CODE,
      })),
      skipDuplicates: true,
    });

    const rawSales = await prisma.rawSales.findMany({
      where: { entryTime: { gte: new Date(updatedSince) } },
    });

    for (const rawSale of rawSales) {
      const storeId = await getStoreIdFromBranch(
        rawSale.branchRef?.toString() || null,
        rawSale.customerName || null
      );
      if (!storeId) continue;

      const inventoryItem = await prisma.rawInventory.findFirst({
        where: { itemCode: rawSale.itemCode || '' },
      });
      if (!inventoryItem) continue;

      let inventoryType: InventoryType = 'OTHER_INVENTORY';
      let inventoryId: number | undefined;

      if (inventoryItem.category?.toUpperCase() === 'MOBILE') {
        inventoryType = 'NEW_PHONE';
        const newPhone = await prisma.newPhone.findFirst({
          where: { model: { contains: inventoryItem.itemName || '' }, storeId },
        });
        inventoryId = newPhone?.id;
      } else {
        const otherInventory = await prisma.otherInventory.findFirst({
          where: { model: { contains: inventoryItem.itemName || '' }, storeId },
        });
        inventoryId = otherInventory?.id;
      }

      if (!inventoryId) continue;

      const existingSale = await prisma.sale.findFirst({
        where: { createdAt: rawSale.entryTime || new Date(), storeId },
      });

      const customer =
        (await prisma.customer.findFirst({ where: { name: rawSale.customerName || '' } })) ||
        (await prisma.customer.create({
          data: { name: rawSale.customerName || 'Unknown Customer', phoneNumber: 'unknown' },
        }));

      if (!existingSale) {
        await prisma.sale.create({
          data: {
            customerId: customer.id,
            storeId,
            paymentMethod: 'CASH',
            totalPrice: rawSale.billNetAmount || 0,
            inventoryType,
            inventoryId,
            quantity: rawSale.quantity || 1,
            status: rawSale.tranType === 'SALE' ? 'COMPLETED' : 'RETURNED',
          },
        });
      } else {
        await prisma.sale.update({
          where: { id: existingSale.id },
          data: { totalPrice: rawSale.billNetAmount || 0, quantity: rawSale.quantity || 1 },
        });
      }

      if (rawSale.tranType === 'SALE' && inventoryId) {
        if (inventoryType === 'NEW_PHONE') {
          await prisma.newPhone.update({
            where: { id: inventoryId },
            data: { totalStock: { decrement: rawSale.quantity || 1 } },
          });
        } else {
          await prisma.otherInventory.update({
            where: { id: inventoryId },
            data: { stock: { decrement: rawSale.quantity || 1 } },
          });
        }
      }
    }

    res.status(200).json({ message: 'Sales synced successfully' });
  } catch (error) {
    console.error('Sales sync error:', error);
    res.status(500).json({ message: 'Sales sync failed', error: (error as Error).message });
  }
};

// ================== HELPER ==================
const getStoreIdFromBranch = async (branchRef: string | null, branchName: string | null) => {
  if (!branchRef && !branchName) return undefined;

  const store = await prisma.store.findFirst({
    where: {
      name: branchName || undefined,
    },
  });
  return store?.id;
};
