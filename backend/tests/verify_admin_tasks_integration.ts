/**
 * Verification Script for Admin Task Integration
 * Run with: npx tsx tests/verify_admin_tasks_integration.ts
 */

import { PrismaClient } from '@prisma/client';
import { Request, Response } from 'express';

import { addDiscountRequest, reviewDiscountRequest } from '../src/controllers/discountRequestController';

const prisma = new PrismaClient();

// Mock Express objects
const mockResponse = () => {
  const res: any = {};
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data: any) => {
    res.body = data;
    return res;
  };
  return res;
};

async function verifyDiscountRequestFlow() {
  console.log('--- Verifying Discount Request -> Admin Task Flow ---');

  // 1. Setup Data
  const store = await prisma.store.findFirst({ where: { isActive: true } });
  const employee = await prisma.user.findFirst({ where: { role: 'EMPLOYEE', isActive: true, storeId: store?.id } });
  const inventory = await prisma.newPhone.findFirst({ where: { isActive: true, storeId: store?.id } });

  if (!store || !employee || !inventory) {
    console.error('❌ Missing prerequisite data (Store, Employee, or Inventory)');
    return;
  }

  console.log(`Using Store: ${store.id}, Employee: ${employee.id}, Inventory: ${inventory.id}`);

  // 2. Mock Request to Create Discount
  const req: any = {
    body: {
      inventoryType: 'NEW_PHONE',
      inventoryId: inventory.id,
      originalPrice: 10000,
      requestedPrice: 9000,
      storeId: store.id,
      customerName: 'Test Customer'
    },
    user: { id: employee.id }
  };
  const res = mockResponse();

  // 3. Call Controller
  await addDiscountRequest(req as Request, res as Response);

  if (res.statusCode !== 201) {
    console.error('❌ Failed to create discount request:', res.body);
    return;
  }

  const discountRequestId = res.body.discountRequest.id;
  console.log(`✅ Discount Request Created: ${discountRequestId}`);

  // 4. Verify Task Creation
  const task = await prisma.task.findFirst({
    where: {
      relatedEntity: 'DISCOUNT_REQUEST',
      relatedId: discountRequestId
    }
  });

  if (task) {
    console.log(`✅ Admin Task Created: ID ${task.id} - ${task.title}`);
  } else {
    console.error('❌ Admin Task NOT Created');
  }

  // 5. Review Discount (Resolve Task)
  console.log('\n--- Reviewing Discount Request ---');
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', isActive: true } });
  
  const reviewReq: any = {
    params: { id: String(discountRequestId) },
    body: {
      status: 'APPROVED',
      adminComment: 'Approved by test script'
    },
    user: { id: admin?.id || employee.id } // Fallback to employee if no admin
  };
  const reviewRes = mockResponse();

  await reviewDiscountRequest(reviewReq as Request, reviewRes as Response);

  if (reviewRes.statusCode !== 200) {
    console.error('❌ Failed to review discount request:', reviewRes.body);
    return;
  }
  console.log('✅ Discount Request Approved');

  // 6. Verify Task Resolution
  const updatedTask = await prisma.task.findUnique({ where: { id: task!.id } });
  if (updatedTask?.status === 'RESOLVED') {
    console.log(`✅ Admin Task Resolved: ${updatedTask.status} at ${updatedTask.resolvedAt}`);
  } else {
    console.error(`❌ Admin Task NOT Resolved. Status: ${updatedTask?.status}`);
  }
}

async function main() {
    try {
        await verifyDiscountRequestFlow();
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
