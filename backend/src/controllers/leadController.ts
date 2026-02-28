import { InventoryType as PrismaInventoryType } from '@prisma/client';
import type { Request, Response } from 'express';
import XLSX from 'xlsx';

import { prisma } from '../configs/database';
import { createAutoFollowUp } from '../services/crm/followUpService';
import { createLeadService, listLeadsForExportService, listLeadsService } from '../services/crm/leadService';
import {
  getLeadIntelligence,
  recomputeLeadScore,
  recomputeLeadScoresBatch,
} from '../services/crm/leadScoringService';
import { actOnLeadRecommendation } from '../services/crm/recommendationService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  badRequestResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';
import { PreferredPaymentMethod } from '../utils/constants';

interface LeadImportRow {
  customerId?: number;
  customerPhone?: string;
  phoneNumber?: string;
  phone?: string;
  customerName?: string;
  name?: string;
  brand?: string;
  model?: string;
  color?: string;
  inventoryType?: string;
  inventoryId?: number;
  phoneVariantId?: number;
  nextFollowUp?: string;
  preferredPaymentMethod?: string;
  preferredPaymentBank?: string;
}

type PreferredPaymentMethodValue =
  (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
type LeadExportFormat = 'csv' | 'xlsx' | 'json';

type LeadImportRecord = LeadImportRow & Record<string, unknown>;

interface LeadExportEntity {
  id: number;
  status: string;
  inventoryType?: string | null;
  inventoryId?: number | null;
  phoneVariantId?: number | null;
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  preferredPaymentMethod?: string | null;
  preferredPaymentBank?: string | null;
  nextFollowUp?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  customer?: {
    id?: number | null;
    name?: string | null;
    phoneNumber?: string | null;
    city?: string | null;
  } | null;
  followUps?: { storeId?: number | null }[] | null;
}

const allowedInventoryTypes = new Set<string>(Object.values(PrismaInventoryType));
const allowedPreferredPaymentMethods = new Set<string>(Object.values(PreferredPaymentMethod));

const normalizePhone = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined;
  const cleaned = String(value).replace(/[^\d]/g, '');
  if (!cleaned) return undefined;
  if (cleaned.length > 10) return cleaned.slice(-10);
  return cleaned;
};

const toOptionalNumber = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  if (!Number.isFinite(num)) return undefined;
  return num;
};

const toOptionalString = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined;
  const s = String(value).trim();
  return s ? s : undefined;
};

const normalizePreferredPaymentMethod = (value: unknown): PreferredPaymentMethodValue | undefined => {
  const s = toOptionalString(value);
  if (!s) return undefined;
  const normalized = s.toUpperCase().replace(/[\s-]+/g, '_');
  return allowedPreferredPaymentMethods.has(normalized)
    ? (normalized as PreferredPaymentMethodValue)
    : undefined;
};

const normalizeInventoryType = (value: unknown): PrismaInventoryType | undefined => {
  const s = toOptionalString(value);
  if (!s) return undefined;
  const normalized = s.toUpperCase().replace(/[\s-]+/g, '_');
  return allowedInventoryTypes.has(normalized) ? (normalized as PrismaInventoryType) : undefined;
};

const parseLeadImportRows = (fileName: string, contentBase64: string): LeadImportRecord[] => {
  const lower = fileName.toLowerCase();
  const buffer = Buffer.from(contentBase64, 'base64');

  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(buffer.toString('utf8'));
    if (Array.isArray(parsed)) return parsed as LeadImportRecord[];
    if (parsed && Array.isArray(parsed.leads)) return parsed.leads as LeadImportRecord[];
    throw new Error('JSON must be an array or { leads: [] }');
  }

  if (lower.endsWith('.csv') || lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) return [];
    const sheet = workbook.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json<LeadImportRecord>(sheet, { defval: '' });
    return rows;
  }

  throw new Error('Unsupported file type. Use CSV, XLSX, XLS, or JSON');
};

const formatLeadRowsForExport = (leads: LeadExportEntity[]) =>
  leads.map(lead => ({
    leadId: lead.id,
    status: lead.status,
    inventoryType: lead.inventoryType ?? '',
    inventoryId: lead.inventoryId ?? '',
    phoneVariantId: lead.phoneVariantId ?? '',
    brand: lead.brand ?? '',
    model: lead.model ?? '',
    color: lead.color ?? '',
    customerId: lead.customer?.id ?? '',
    customerName: lead.customer?.name ?? '',
    customerPhone: lead.customer?.phoneNumber ?? '',
    customerCity: lead.customer?.city ?? '',
    preferredPaymentMethod: lead.preferredPaymentMethod ?? '',
    preferredPaymentBank: lead.preferredPaymentBank ?? '',
    nextFollowUp: lead.nextFollowUp ? new Date(lead.nextFollowUp).toISOString() : '',
    followUpStoreIds: Array.isArray(lead.followUps)
      ? lead.followUps.map(f => f.storeId).filter(Boolean).join(',')
      : '',
    createdAt: lead.createdAt ? new Date(lead.createdAt).toISOString() : '',
    updatedAt: lead.updatedAt ? new Date(lead.updatedAt).toISOString() : '',
  }));

const buildExportFile = (rows: Record<string, unknown>[], format: LeadExportFormat) => {
  if (format === 'json') {
    const buffer = Buffer.from(JSON.stringify(rows, null, 2), 'utf8');
    return { content: buffer, extension: 'json', mimeType: 'application/json' };
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');

  if (format === 'csv') {
    const content = XLSX.write(workbook, { type: 'buffer', bookType: 'csv' });
    return { content, extension: 'csv', mimeType: 'text/csv' };
  }

  const content = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return {
    content,
    extension: 'xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
};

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

    // Event-driven intelligence recompute
    await recomputeLeadScore(lead.id).catch(() => null);
  } catch (error) {
    errorResponse(res, 'Failed to create lead', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const importLeads = async (req: Request, res: Response): Promise<void> => {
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

    const { contentBase64, fileName } = req.body as { fileName: string; contentBase64: string };
    const rows = parseLeadImportRows(fileName, contentBase64);

    if (!rows.length) {
      badRequestResponse(res, 'No rows found in import file');
      return;
    }

    let created = 0;
    let failed = 0;
    const errors: { index: number; message: string }[] = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];

      try {
        const customerIdFromFile = toOptionalNumber(row.customerId);
        let customerId = customerIdFromFile;

        if (!customerId) {
          const phone = normalizePhone(row.customerPhone || row.phoneNumber || row.phone);

          if (!phone) {
            throw new Error('Missing customerId or customer phone');
          }

          const existingCustomer = await prisma.customer.findUnique({
            where: { phoneNumber: phone },
            select: { id: true },
          });

          if (existingCustomer) {
            customerId = existingCustomer.id;
          } else {
            const customerName =
              toOptionalString(row.customerName || row.name) ||
              `Imported Customer ${phone}`;

            const customer = await prisma.customer.create({
              data: {
                name: customerName,
                phoneNumber: phone,
              },
              select: { id: true },
            });
            customerId = customer.id;
          }
        }

        if (!customerId) {
          throw new Error('Could not resolve customer');
        }

        const nextFollowUpString = toOptionalString(row.nextFollowUp);
        if (nextFollowUpString) {
          const parsedDate = new Date(nextFollowUpString);
          if (Number.isNaN(parsedDate.getTime())) {
            throw new Error('Invalid nextFollowUp date');
          }
        }

        await createLeadService({
          customerId,
          storeId: user.storeId,
          createdById: userId,
          brand: toOptionalString(row.brand),
          model: toOptionalString(row.model),
          color: toOptionalString(row.color),
          inventoryType: normalizeInventoryType(row.inventoryType),
          inventoryId: toOptionalNumber(row.inventoryId),
          phoneVariantId: toOptionalNumber(row.phoneVariantId),
          nextFollowUp: nextFollowUpString,
          preferredPaymentMethod: normalizePreferredPaymentMethod(row.preferredPaymentMethod),
          preferredPaymentBank: toOptionalString(row.preferredPaymentBank),
        });

        created += 1;
      } catch (error) {
        failed += 1;
        errors.push({
          index: i + 1,
          message: error instanceof Error ? error.message : 'Unknown import error',
        });
      }
    }

    successResponse(
      res,
      {
        totalRows: rows.length,
        created,
        failed,
        errors: errors.slice(0, 100),
      },
      'Lead import completed'
    );
  } catch (error) {
    errorResponse(res, 'Failed to import leads', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listLeads = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      status,
      preferredPaymentMethod,
      storeId,
      followUpDue,
      search,
      inventoryType,
      dateFrom,
      dateTo,
    } = req.query;

    const result = await listLeadsService({
      page: Number(page),
      limit: Number(limit),
      status: status as string,
      preferredPaymentMethod: preferredPaymentMethod as PreferredPaymentMethodValue | undefined,
      storeId: storeId ? Number(storeId) : undefined,
      followUpDue: followUpDue === 'true',
      search: search as string,
      inventoryType: inventoryType as PrismaInventoryType | undefined,
      dateFrom: dateFrom as string | undefined,
      dateTo: dateTo as string | undefined,
    });

    successResponse(res, result, 'Leads retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch leads', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportLeads = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      format,
      status,
      inventoryType,
      storeId,
      preferredPaymentMethod,
      followUpDue,
      search,
      dateFrom,
      dateTo,
    } = req.body as {
      format: LeadExportFormat;
      status?: string;
      inventoryType?: PrismaInventoryType;
      storeId?: number;
      preferredPaymentMethod?: PreferredPaymentMethodValue;
      followUpDue?: boolean;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
    };

    const leads = await listLeadsForExportService({
      status,
      inventoryType,
      storeId,
      preferredPaymentMethod,
      followUpDue,
      search,
      dateFrom,
      dateTo,
    });

    const rows = formatLeadRowsForExport(leads);
    const exportedAt = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    const file = buildExportFile(rows, format);
    const fileName = `leads-export-${exportedAt}.${file.extension}`;

    successResponse(
      res,
      {
        fileName,
        mimeType: file.mimeType,
        contentBase64: file.content.toString('base64'),
        totalRows: rows.length,
      },
      'Leads exported successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to export leads', 500, 'INTERNAL_ERROR', error as Error);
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
  } catch (error) {
    errorResponse(res, 'Failed to fetch lead', 500, 'INTERNAL_ERROR', error as Error);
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

    // Event-driven intelligence recompute
    await recomputeLeadScore(lead.id).catch(() => null);

    successResponse(res, lead, 'Lead status updated');
  } catch (error) {
    errorResponse(res, 'Failed to update lead status', 500, 'INTERNAL_ERROR', error as Error);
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

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
      select: { storeId: true },
    });
    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store not assigned');
      return;
    }

    const nextDate = new Date(followUpDate);
    if (Number.isNaN(nextDate.getTime())) {
      badRequestResponse(res, 'Invalid follow-up date');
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
        data: { nextFollowUp: nextDate },
      }),
      prisma.followUp.create({
        data: {
          customerId: lead.customerId,
          leadId,
          createdById: userId,
          assignedToId: userId,
          followUpDate: nextDate,
          status: 'PENDING',
          note,
          storeId: user.storeId,
        },
      }),
    ]);

    // Event-driven intelligence recompute
    await recomputeLeadScore(leadId).catch(() => null);

    successResponse(res, null, 'Follow-up scheduled successfully');
  } catch (error) {
    errorResponse(res, 'Failed to update follow-up', 500, 'INTERNAL_ERROR', error as Error);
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
  } catch (error) {
    errorResponse(res, 'Failed to delete lead', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const recomputeLeadScoreEndpoint = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const result = await recomputeLeadScore(leadId);
    successResponse(res, { leadId, ...result }, 'Lead score recomputed');
  } catch (error) {
    if ((error as Error).message === 'Lead not found') {
      notFoundResponse(res, 'Lead not found');
      return;
    }
    errorResponse(res, 'Failed to recompute lead score', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getLeadIntelligenceEndpoint = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const data = await getLeadIntelligence(leadId);
    successResponse(res, data, 'Lead intelligence retrieved');
  } catch (error) {
    if ((error as Error).message === 'Lead not found') {
      notFoundResponse(res, 'Lead not found');
      return;
    }
    errorResponse(res, 'Failed to retrieve lead intelligence', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const recomputeLeadScoresBatchEndpoint = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await recomputeLeadScoresBatch({
      dateFrom: req.body.dateFrom ? new Date(req.body.dateFrom) : undefined,
      dateTo: req.body.dateTo ? new Date(req.body.dateTo) : undefined,
      limit: req.body.limit ? Number(req.body.limit) : undefined,
      status: req.body.status,
      storeId: req.body.storeId ? Number(req.body.storeId) : undefined,
    });
    successResponse(res, result, 'Lead scores batch recomputed');
  } catch (error) {
    errorResponse(res, 'Failed to recompute lead scores', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const actOnRecommendationEndpoint = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const recommendationId = Number(req.params.recId);
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const result = await actOnLeadRecommendation({
      action: req.body.action,
      actedById: userId,
      assigneeId: req.body.assigneeId ? Number(req.body.assigneeId) : undefined,
      dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      leadId,
      note: req.body.note,
      recommendationId,
      storeId: req.user?.storeId || req.body.storeId,
    });
    successResponse(res, result, 'Recommendation action completed');
  } catch (error) {
    if ((error as Error).message === 'Recommendation not found') {
      notFoundResponse(res, 'Recommendation not found');
      return;
    }
    if ((error as Error).message === 'Store is required to create task') {
      badRequestResponse(res, 'Store is required to create task');
      return;
    }
    errorResponse(res, 'Failed to act on recommendation', 500, 'INTERNAL_ERROR', error as Error);
  }
};
