/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  paginatedResponse,
} from '../utils/apiResponse';
import { CustomerRole } from '../utils/constants';
import { buildExportPayload } from '../utils/exportFile';
import { getUpdatedFields } from '../utils/getUpdatedFields';
import { recomputeScoresForCustomer } from '../services/crm/leadScoringService';

const isPreferredPaymentColumnMissing = (error: unknown): boolean => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return (
      error.code === 'P2022' &&
      (String(error.message).includes('preferredPaymentMethod') ||
        String(error.message).includes('preferredPaymentBank'))
    );
  }
  return false;
};

export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      phoneNumber,
      email,
      address,
      pinCode,
      district,
      city,
      state,
      country,
      role,
      preferredPaymentMethod,
      preferredPaymentBank,
    } = req.body;

    let customer;
    try {
      customer = await prisma.customer.create({
        data: {
          name,
          phoneNumber,
          email,
          address,
          pinCode,
          district,
          city,
          state,
          country,
          role: role || CustomerRole.CUSTOMER,
          preferredPaymentMethod,
          preferredPaymentBank,
        } as any,
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          preferredPaymentMethod: true,
          preferredPaymentBank: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          role: true,
        } as any,
      });
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      customer = await prisma.customer.create({
        data: {
          name,
          phoneNumber,
          email,
          address,
          pinCode,
          district,
          city,
          state,
          country,
          role: role || CustomerRole.CUSTOMER,
        },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          role: true,
        },
      });
    }

    createdResponse(res, customer, 'Customer created successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      name,
      phoneNumber,
      email,
      address,
      pinCode,
      district,
      city,
      state,
      country,
      role,
      preferredPaymentMethod,
      preferredPaymentBank,
    } = req.body;

    const customer = await prisma.customer.findUnique({ where: { id: Number(id) } });
    if (!customer) {
      notFoundResponse(res, 'Customer not found');
      return;
    }

    const originalInput = {
      name: customer.name,
      phoneNumber: customer.phoneNumber,
      email: customer.email,
      address: customer.address,
      pinCode: customer.pinCode,
      district: customer.district,
      city: customer.city,
      state: customer.state,
      country: customer.country,
      role: customer.role,
      preferredPaymentMethod: customer.preferredPaymentMethod,
      preferredPaymentBank: (customer as any).preferredPaymentBank,
    };

     
    const newInput: Record<string, any> = {
      name,
      phoneNumber,
      email,
      address,
      pinCode,
      district,
      city,
      state,
      country,
      role,
      preferredPaymentMethod,
      preferredPaymentBank,
    };

    const updatedFields = getUpdatedFields(originalInput, newInput);

    let updatedCustomer;
    try {
      updatedCustomer = await prisma.customer.update({
        where: { id: Number(id) },
        data: {
          name,
          phoneNumber,
          email,
          address,
          pinCode,
          district,
          city,
          state,
          country,
          role,
          preferredPaymentMethod,
          preferredPaymentBank,
        } as any,
        select: {
          id: true,
          name: true,
          preferredPaymentMethod: true,
          preferredPaymentBank: true,
        } as any,
      });
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      updatedCustomer = await prisma.customer.update({
        where: { id: Number(id) },
        data: {
          name,
          phoneNumber,
          email,
          address,
          pinCode,
          district,
          city,
          state,
          country,
          role,
        },
        select: {
          id: true,
          name: true,
        },
      });
    }

    successResponse(res, { customer: updatedCustomer, updatedFields }, 'Customer updated successfully');

    if (updatedFields.preferredPaymentMethod || updatedFields.preferredPaymentBank) {
      await recomputeScoresForCustomer(Number(id)).catch(() => null);
    }
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const deleteCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id: Number(id) },
    });

    if (!customer) {
      notFoundResponse(res, 'Customer not found');
      return;
    }

    // Soft delete - set isActive to false
    await prisma.customer.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    successResponse(res, { id: Number(id) }, 'Customer deleted successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error) ;
  }
};

export const getCustomerById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    let customer;
    try {
      customer = await prisma.customer.findUnique({
        where: { id: Number(id) },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          preferredPaymentMethod: true,
          preferredPaymentBank: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          state: true,
          country: true,
          role: true,
          convertedFromLeadAt: true,
          lastInteraction: true,
          createdAt: true,
          updatedAt: true,
          sales: {
            select: {
              id: true,
              totalPrice: true,
              paymentMethod: true,
              quantity: true,
              inventoryType: true,
              inventoryId: true,
              createdAt: true,
            },
          },
          leads: {
            select: {
              id: true,
              inventoryType: true,
              inventoryId: true,
              brand: true,
              model: true,
              status: true,
              pipelineStage: true,
              leadSource: true,
              ownerId: true,
              nextFollowUp: true,
              createdAt: true,
            } as any,
          },
          activities: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
          identity: {
            select: {
              aadharNumber: true,
              panCardNumber: true,
              createdAt: true,
            },
          },
        } as any,
      });
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      customer = await prisma.customer.findUnique({
        where: { id: Number(id) },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          state: true,
          country: true,
          role: true,
          convertedFromLeadAt: true,
          lastInteraction: true,
          createdAt: true,
          updatedAt: true,
          sales: {
            select: {
              id: true,
              totalPrice: true,
              paymentMethod: true,
              quantity: true,
              inventoryType: true,
              inventoryId: true,
              createdAt: true,
            },
          },
          leads: {
            select: {
              id: true,
              inventoryType: true,
              inventoryId: true,
              brand: true,
              model: true,
              status: true,
              pipelineStage: true,
              leadSource: true,
              ownerId: true,
              nextFollowUp: true,
              createdAt: true,
            } as any,
          },
          activities: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
          identity: {
            select: {
              aadharNumber: true,
              panCardNumber: true,
              createdAt: true,
            },
          },
        } as any,
      });
    }

    if (!customer) {
      notFoundResponse(res, 'Customer not found');
      return;
    }

    successResponse(res, customer, 'Customer retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getCustomers = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '20',
      search,
      role,
      city,
      state,
      hasOpenLead,
      hasWonLead,
      hasLostLead,
      leadOwnerId,
      lastActivityBefore,
      inactiveDays,
    } = req.query as {
      page?: number;
      limit?: number;
      search?: string;
      role?: string;
      city?: string;
      state?: string;
      hasOpenLead?: string;
      hasWonLead?: string;
      hasLostLead?: string;
      leadOwnerId?: string;
      lastActivityBefore?: string;
      inactiveDays?: number;
    };

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;
    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { phoneNumber: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { pinCode: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { district: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { city: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ];
    }
    if (role && (role === CustomerRole.CUSTOMER || role === CustomerRole.DEALER)) {
      where.role = { equals: role };
    }
    if (city) {
      where.city = { contains: city, mode: Prisma.QueryMode.insensitive };
    }
    if (state) {
      where.state = { contains: state, mode: Prisma.QueryMode.insensitive };
    }
    if (hasOpenLead === 'true') {
      where.leads = {
        some: {
          isActive: true,
          status: { notIn: ['WON', 'LOST'] },
        },
      };
    } else if (hasOpenLead === 'false') {
      where.NOT = [
        ...(where.NOT ? (Array.isArray(where.NOT) ? where.NOT : [where.NOT]) : []),
        {
          leads: {
            some: {
              isActive: true,
              status: { notIn: ['WON', 'LOST'] },
            },
          },
        },
      ];
    }
    if (hasWonLead === 'true') {
      where.leads = {
        ...(where.leads as Prisma.LeadListRelationFilter | undefined),
        some: {
          ...(where.leads && 'some' in (where.leads as any) ? (where.leads as any).some : {}),
          isActive: true,
          status: 'WON',
        },
      };
    }
    if (hasLostLead === 'true') {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              status: 'LOST',
            },
          },
        },
      ];
    }
    if (leadOwnerId) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              ownerId: Number(leadOwnerId),
            },
          },
        },
      ];
    }
    if (lastActivityBefore) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          OR: [
            { lastInteraction: { lte: new Date(lastActivityBefore) } },
            {
              activities: {
                some: {
                  createdAt: { lte: new Date(lastActivityBefore) },
                },
              },
            },
          ],
        },
      ];
    }
    if (inactiveDays) {
      const inactiveThreshold = new Date();
      inactiveThreshold.setDate(inactiveThreshold.getDate() - Number(inactiveDays));
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          OR: [
            { lastInteraction: { lte: inactiveThreshold } },
            {
              lastInteraction: null,
              updatedAt: { lte: inactiveThreshold },
            },
          ],
        },
      ];
    }

    let customers: any[];
    let total;
    try {
      [customers, total] = await Promise.all([
        prisma.customer.findMany({
          where,
          skip,
          take: limitNumber,
          select: {
            id: true,
            preferredPaymentMethod: true,
            preferredPaymentBank: true,
            name: true,
            phoneNumber: true,
            address: true,
            pinCode: true,
            district: true,
            city: true,
            role: true,
            convertedFromLeadAt: true,
            lastInteraction: true,
            leads: {
              where: { isActive: true },
              select: {
                id: true,
                status: true,
                ownerId: true,
              } as any,
            },
            activities: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true },
            },
          } as any,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.customer.count({ where }),
      ]);
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      [customers, total] = await Promise.all([
        prisma.customer.findMany({
          where,
          skip,
          take: limitNumber,
          select: {
            id: true,
            name: true,
            phoneNumber: true,
            address: true,
            pinCode: true,
            district: true,
            city: true,
            role: true,
            convertedFromLeadAt: true,
            lastInteraction: true,
            leads: {
              where: { isActive: true },
              select: {
                id: true,
                status: true,
                ownerId: true,
              } as any,
            },
            activities: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true },
            },
          } as any,
          orderBy: { createdAt: 'desc' },
        } as any),
        prisma.customer.count({ where }),
      ]);
    }

    customers = customers.map((customer) => {
      const leads = Array.isArray(customer.leads) ? customer.leads : [];
      const statuses = leads.map((lead: any) => lead.status);
      return {
        ...customer,
        hasOpenLead: leads.some((lead: any) => !['WON', 'LOST'].includes(lead.status)),
        hasWonLead: statuses.includes('WON'),
        hasLostLead: statuses.includes('LOST'),
        leadOwnerIds: [...new Set(leads.map((lead: any) => lead.ownerId).filter(Boolean))],
        lastActivityAt: customer.activities?.[0]?.createdAt ?? customer.lastInteraction ?? null,
      };
    });

    paginatedResponse(
      res,       
      customers as any[],
      {
        page: pageNumber,
        limit: limitNumber,
        total,
        totalPages: Math.ceil(total / limitNumber),
      },
      'Customers retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportCustomers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { city, role, search, state, format, hasOpenLead, hasWonLead, hasLostLead, leadOwnerId, lastActivityBefore, inactiveDays } = req.body as {
      city?: string;
      format: 'csv' | 'xlsx' | 'json';
      role?: string;
      search?: string;
      state?: string;
      hasOpenLead?: boolean;
      hasWonLead?: boolean;
      hasLostLead?: boolean;
      leadOwnerId?: number;
      lastActivityBefore?: string;
      inactiveDays?: number;
    };
    const requesterStoreId = req.user?.role === 'ADMIN' ? null : req.user?.storeId ?? null;

    if (req.user?.role !== 'ADMIN' && !requesterStoreId) {
      errorResponse(res, 'A store assignment is required to export customers', 403, 'FORBIDDEN');
      return;
    }

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { phoneNumber: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { pinCode: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { district: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { city: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ];
    }
    if (role && (role === CustomerRole.CUSTOMER || role === CustomerRole.DEALER)) {
      where.role = { equals: role };
    }
    if (city) {
      where.city = { contains: city, mode: Prisma.QueryMode.insensitive };
    }
    if (state) {
      where.state = { contains: state, mode: Prisma.QueryMode.insensitive };
    }
    if (hasOpenLead === true) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              status: { notIn: ['WON', 'LOST'] },
            },
          },
        },
      ];
    }
    if (hasWonLead === true) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              status: 'WON',
            },
          },
        },
      ];
    }
    if (hasLostLead === true) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              status: 'LOST',
            },
          },
        },
      ];
    }
    if (leadOwnerId) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          leads: {
            some: {
              isActive: true,
              ownerId: Number(leadOwnerId),
            },
          },
        },
      ];
    }
    if (lastActivityBefore) {
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          OR: [
            { lastInteraction: { lte: new Date(lastActivityBefore) } },
            { activities: { some: { createdAt: { lte: new Date(lastActivityBefore) } } } },
          ],
        },
      ];
    }
    if (inactiveDays) {
      const inactiveThreshold = new Date();
      inactiveThreshold.setDate(inactiveThreshold.getDate() - Number(inactiveDays));
      where.AND = [
        ...(where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : []),
        {
          OR: [
            { lastInteraction: { lte: inactiveThreshold } },
            { lastInteraction: null, updatedAt: { lte: inactiveThreshold } },
          ],
        },
      ];
    }
    if (requesterStoreId) {
      where.sales = {
        some: {
          isActive: true,
          storeId: Number(requesterStoreId),
        },
      };
    }

    let customers: any[];
    try {
      customers = await prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          state: true,
          country: true,
          role: true,
          preferredPaymentMethod: true,
          preferredPaymentBank: true,
          convertedFromLeadAt: true,
          leads: {
            where: { isActive: true },
            select: {
              status: true,
              ownerId: true,
            } as any,
          },
          activities: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
          createdAt: true,
        } as any,
      } as any);
    } catch (error) {
      if (!isPreferredPaymentColumnMissing(error)) throw error;
      customers = await prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phoneNumber: true,
          email: true,
          address: true,
          pinCode: true,
          district: true,
          city: true,
          state: true,
          country: true,
          role: true,
          convertedFromLeadAt: true,
          leads: {
            where: { isActive: true },
            select: {
              status: true,
              ownerId: true,
            } as any,
          },
          activities: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
          createdAt: true,
        } as any,
      } as any);
    }

    const rows = customers.map((item) => ({
      address: item.address ?? '',
      city: item.city ?? '',
      country: item.country ?? '',
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
      customerId: item.id,
      district: item.district ?? '',
      email: item.email ?? '',
      name: item.name,
      phoneNumber: item.phoneNumber,
      pinCode: item.pinCode ?? '',
      preferredPaymentBank: (item as any).preferredPaymentBank ?? '',
      preferredPaymentMethod: (item as any).preferredPaymentMethod ?? '',
      role: item.role,
      state: item.state ?? '',
      convertedFromLeadAt: item.convertedFromLeadAt ? new Date(item.convertedFromLeadAt).toISOString() : '',
      hasOpenLead: Array.isArray(item.leads) ? item.leads.some((lead: any) => !['WON', 'LOST'].includes(lead.status)) : false,
      hasWonLead: Array.isArray(item.leads) ? item.leads.some((lead: any) => lead.status === 'WON') : false,
      hasLostLead: Array.isArray(item.leads) ? item.leads.some((lead: any) => lead.status === 'LOST') : false,
      leadOwnerIds: Array.isArray(item.leads)
        ? [...new Set(item.leads.map((lead: any) => lead.ownerId).filter(Boolean))].join(',')
        : '',
      lastActivityAt: item.activities?.[0]?.createdAt ? new Date(item.activities[0].createdAt).toISOString() : '',
    }));

    const payload = buildExportPayload(rows, format, 'customers-export');
    successResponse(res, payload, 'Customers exported successfully');
  } catch (error) {
    errorResponse(res, 'Internal server error', 500, 'INTERNAL_ERROR', error as Error);
  }
};
