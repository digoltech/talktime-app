import { InventoryType as PrismaInventoryType, TaskPriority } from '@prisma/client';
import type { Request, Response } from 'express';
import XLSX from 'xlsx';

import { prisma } from '../configs/database';
import { createAutoFollowUp } from '../services/crm/followUpService';
import { createAdminTask } from '../services/adminTaskService';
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
import { CustomerRole, PreferredPaymentMethod, UserRole } from '../utils/constants';

interface LeadImportRow {
  customerId?: number;
  customerPhone?: string;
  phoneNumber?: string;
  phone?: string;
  customerName?: string;
  name?: string;
  customerEmail?: string;
  email?: string;
  customerAddress?: string;
  address?: string;
  customerCity?: string;
  city?: string;
  brand?: string;
  model?: string;
  color?: string;
  inventoryType?: string;
  inventoryId?: number;
  phoneVariantId?: number;
  nextFollowUp?: string;
  leadSource?: string;
  pipelineStage?: string;
  ownerId?: number;
  budgetMin?: number;
  budgetMax?: number;
  budgetNotes?: string;
  winReason?: string;
  lossReason?: string;
  purchaseTimeline?: string;
  isDecisionMaker?: boolean | string;
  qualificationNotes?: string;
  preferredPaymentMethod?: string;
  preferredPaymentBank?: string;
}

type LeadImportProvider = 'GENERIC' | 'GOOGLE_LEADS' | 'FACEBOOK_META_LEADS';
type PreferredPaymentMethodValue =
  (typeof PreferredPaymentMethod)[keyof typeof PreferredPaymentMethod];
type LeadExportFormat = 'csv' | 'xlsx' | 'json';

type LeadImportRecord = LeadImportRow & Record<string, unknown>;

interface LeadExportEntity {
  id: number;
  status: string;
  pipelineStage?: string | null;
  leadSource?: string | null;
  ownerId?: number | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  budgetNotes?: string | null;
  winReason?: string | null;
  lossReason?: string | null;
  purchaseTimeline?: string | null;
  isDecisionMaker?: boolean | null;
  qualificationNotes?: string | null;
  qualifiedAt?: Date | string | null;
  proposalSentAt?: Date | string | null;
  wonAt?: Date | string | null;
  lostAt?: Date | string | null;
  convertedToCustomerAt?: Date | string | null;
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
  owner?: {
    id?: number | null;
    name?: string | null;
  } | null;
  followUps?: { storeId?: number | null }[] | null;
}

const pipelineStages = [
  'NEW_LEAD',
  'CONTACTED',
  'INTERESTED',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'WON',
  'LOST',
] as const;

const toPipelineStage = (value?: string | null) => {
  const legacyMap: Record<string, (typeof pipelineStages)[number]> = {
    PENDING: 'NEW_LEAD',
    NEGOTIATION: 'QUALIFIED',
    INTERESTED: 'INTERESTED',
    WON: 'WON',
    LOST: 'LOST',
    CONTACTED: 'CONTACTED',
    QUALIFIED: 'QUALIFIED',
    PROPOSAL_SENT: 'PROPOSAL_SENT',
    NEW_LEAD: 'NEW_LEAD',
  };

  return legacyMap[value || ''] || 'NEW_LEAD';
};

const nextBusinessDay = (days = 1) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

const runCoreLeadAutomation = async ({
  actorId,
  leadId,
  customerId,
  ownerId,
  stage,
  storeId,
  createReengagementTask = false,
}: {
  actorId: number;
  leadId: number;
  customerId: number;
  ownerId: number;
  stage: string;
  storeId: number;
  createReengagementTask?: boolean;
}) => {
  if (stage === 'NEW_LEAD' || stage === 'CONTACTED') {
    await prisma.notification.create({
      data: {
        userId: ownerId,
        title: 'Lead reminder due in 24 hours',
        message: 'This lead needs a response follow-up if still inactive.',
        type: 'FOLLOW_UP_REMINDER' as any,
        entity: 'Lead',
        entityId: leadId,
      },
    });

    await prisma.customerActivity.create({
      data: {
        customerId,
        activityType: 'LEAD_REMINDER_TRIGGERED',
        entity: 'Lead',
        entityId: leadId,
        description: '24-hour reminder automation queued',
      },
    });
  }

  if (stage === 'INTERESTED') {
    await prisma.customerActivity.create({
      data: {
        customerId,
        activityType: 'BROCHURE_TRIGGERED',
        entity: 'Lead',
        entityId: leadId,
        description: 'Brochure reminder triggered after lead became interested',
      },
    });

    await prisma.notification.create({
      data: {
        userId: ownerId,
        title: 'Send brochure to lead',
        message: 'This lead moved to Interested. Send the brochure and continue the follow-up.',
        type: 'LEAD_CREATED' as any,
        entity: 'Lead',
        entityId: leadId,
      },
    });

    await createAutoFollowUp({
      customerId,
      leadId,
      storeId,
      assignedToId: ownerId,
      createdById: actorId,
      followUpDate: nextBusinessDay(1),
      note: 'Brochure follow-up for interested lead',
      type: 'BROCHURE',
    });
  }

  if (stage === 'WON') {
    await prisma.customerActivity.create({
      data: {
        customerId,
        activityType: 'LEAD_WON',
        entity: 'Lead',
        entityId: leadId,
        description: 'Lead converted successfully and is ready for invoicing',
      },
    });

    await createAdminTask({
      title: 'Create invoice for won lead',
      description: `Lead #${leadId} was marked won. Create invoice and prepare delivery flow.`,
      priority: TaskPriority.MEDIUM,
      storeId,
      createdById: actorId,
      relatedEntity: 'LEAD',
      relatedId: leadId,
      assignedToId: ownerId,
    });
  }

  if (createReengagementTask) {
    await prisma.customerActivity.create({
      data: {
        customerId,
        activityType: 'REENGAGEMENT_TRIGGERED',
        entity: 'Lead',
        entityId: leadId,
        description: 'Lead inactive for 30 days and marked for re-engagement',
      },
    });

    await createAdminTask({
      title: 'Run re-engagement for stale lead',
      description: `Lead #${leadId} has been inactive for 30 days. Re-engage this contact.`,
      priority: TaskPriority.MEDIUM,
      storeId,
      createdById: actorId,
      relatedEntity: 'LEAD',
      relatedId: leadId,
      assignedToId: ownerId,
    });
  }
};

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

const parseBoolean = (value: unknown): boolean | undefined => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
};

const pipelineStageIndex = (stage: string) => {
  const idx = pipelineStages.indexOf(toPipelineStage(stage));
  return idx === -1 ? 0 : idx;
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

const normalizeImportHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const getRowValue = (row: LeadImportRecord, aliases: string[]): unknown => {
  const normalizedAliasSet = new Set(aliases.map(normalizeImportHeader));
  const directMatch = aliases.find(alias => row[alias] !== undefined && row[alias] !== '');
  if (directMatch) return row[directMatch];

  for (const [key, value] of Object.entries(row)) {
    if (value === undefined || value === '') continue;
    if (normalizedAliasSet.has(normalizeImportHeader(key))) {
      return value;
    }
  }

  return undefined;
};

const normalizeImportedLeadSource = (value?: string | null): string | undefined => {
  const source = toOptionalString(value);
  if (!source) return undefined;

  const normalized = source.toUpperCase().replace(/[\s-]+/g, '_');
  if (['GOOGLE', 'GOOGLE_AD', 'GOOGLE_ADS', 'GOOGLE_LEAD', 'GOOGLE_LEADS'].includes(normalized)) {
    return 'GOOGLE_LEADS';
  }
  if (
    [
      'FACEBOOK',
      'FACEBOOK_AD',
      'FACEBOOK_ADS',
      'FACEBOOK_META',
      'META',
      'META_ADS',
      'META_LEADS',
      'FACEBOOK_META_LEADS',
    ].includes(normalized)
  ) {
    return 'FACEBOOK_META_LEADS';
  }
  return normalized;
};

const deriveLeadSourceByProvider = (provider: LeadImportProvider, row: LeadImportRecord): string => {
  const explicitSource = normalizeImportedLeadSource(
    getRowValue(row, ['leadSource', 'lead source', 'source', 'platform'])
  );

  if (explicitSource) {
    return explicitSource;
  }

  if (provider === 'GOOGLE_LEADS') return 'GOOGLE_LEADS';
  if (provider === 'FACEBOOK_META_LEADS') return 'FACEBOOK_META_LEADS';
  return 'WALK_IN_ENTRY';
};

const mapImportRow = (row: LeadImportRecord, provider: LeadImportProvider): LeadImportRow => {
  if (provider === 'GENERIC') {
    return row as LeadImportRow;
  }

  return {
    customerId: toOptionalNumber(getRowValue(row, ['customerId', 'customer id'])),
    customerName: toOptionalString(
      getRowValue(row, ['customerName', 'customer name', 'full_name', 'full name', 'name'])
    ),
    customerPhone: toOptionalString(
      getRowValue(row, ['customerPhone', 'customer phone', 'phoneNumber', 'phone number', 'phone', 'mobile', 'mobile number'])
    ),
    customerEmail: toOptionalString(getRowValue(row, ['customerEmail', 'customer email', 'email', 'email address'])),
    customerCity: toOptionalString(getRowValue(row, ['customerCity', 'customer city', 'city', 'location'])),
    customerAddress: toOptionalString(getRowValue(row, ['customerAddress', 'customer address', 'address', 'street address'])),
    brand: toOptionalString(getRowValue(row, ['brand', 'vehicle make', 'interested brand'])),
    model: toOptionalString(
      getRowValue(row, ['model', 'vehicle model', 'product', 'product name', 'interested model', 'service_interest', 'service interest'])
    ),
    color: toOptionalString(getRowValue(row, ['color', 'colour'])),
    nextFollowUp: toOptionalString(
      getRowValue(row, ['nextFollowUp', 'next follow up', 'followUpDate', 'follow up date'])
    ),
    ownerId: toOptionalNumber(getRowValue(row, ['ownerId', 'owner id', 'assignedTo', 'assigned to'])),
    budgetMin: toOptionalNumber(getRowValue(row, ['budgetMin', 'budget min', 'minimum budget'])),
    budgetMax: toOptionalNumber(getRowValue(row, ['budgetMax', 'budget max', 'maximum budget', 'budget'])),
    budgetNotes: toOptionalString(getRowValue(row, ['budgetNotes', 'budget notes'])),
    purchaseTimeline: toOptionalString(getRowValue(row, ['purchaseTimeline', 'purchase timeline', 'timeline'])),
    isDecisionMaker: parseBoolean(getRowValue(row, ['isDecisionMaker', 'is decision maker', 'decision maker'])),
    qualificationNotes: toOptionalString(
      getRowValue(row, [
        'qualificationNotes',
        'qualification notes',
        'campaignName',
        'campaign name',
        'adName',
        'ad name',
        'adSetName',
        'ad set name',
        'leadFormName',
        'lead form name',
        'message',
        'notes',
        'conversion_name',
        'conversion name',
        'company_name',
        'company name',
        'job_title',
        'job title',
      ])
    ),
    preferredPaymentMethod: toOptionalString(
      getRowValue(row, ['preferredPaymentMethod', 'preferred payment method', 'paymentMethod', 'payment method'])
    ),
    preferredPaymentBank: toOptionalString(
      getRowValue(row, ['preferredPaymentBank', 'preferred payment bank', 'bank', 'bank name'])
    ),
    leadSource: deriveLeadSourceByProvider(provider, row),
    pipelineStage: toOptionalString(getRowValue(row, ['pipelineStage', 'pipeline stage', 'status'])),
  };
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
    pipelineStage: lead.pipelineStage ?? lead.status,
    leadSource: lead.leadSource ?? '',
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
    ownerId: lead.owner?.id ?? lead.ownerId ?? '',
    ownerName: lead.owner?.name ?? '',
    preferredPaymentMethod: lead.preferredPaymentMethod ?? '',
    preferredPaymentBank: lead.preferredPaymentBank ?? '',
    budgetMin: lead.budgetMin ?? '',
    budgetMax: lead.budgetMax ?? '',
    budgetNotes: lead.budgetNotes ?? '',
    winReason: lead.winReason ?? '',
    lossReason: lead.lossReason ?? '',
    purchaseTimeline: lead.purchaseTimeline ?? '',
    isDecisionMaker: typeof lead.isDecisionMaker === 'boolean' ? String(lead.isDecisionMaker) : '',
    qualificationNotes: lead.qualificationNotes ?? '',
    nextFollowUp: lead.nextFollowUp ? new Date(lead.nextFollowUp).toISOString() : '',
    qualifiedAt: lead.qualifiedAt ? new Date(lead.qualifiedAt).toISOString() : '',
    proposalSentAt: lead.proposalSentAt ? new Date(lead.proposalSentAt).toISOString() : '',
    wonAt: lead.wonAt ? new Date(lead.wonAt).toISOString() : '',
    lostAt: lead.lostAt ? new Date(lead.lostAt).toISOString() : '',
    convertedToCustomerAt: lead.convertedToCustomerAt ? new Date(lead.convertedToCustomerAt).toISOString() : '',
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

    if (!req.body.nextFollowUp) {
      await createAutoFollowUp({
        customerId: (lead as any).customerId,
        leadId: (lead as any).id,
        storeId: user.storeId,
        createdById: userId,
        assignedToId: (lead as any).ownerId ?? userId,
        followUpDate: nextBusinessDay(1),
        note: 'Auto follow-up after lead creation',
      });
    }

    if ((lead as any).status === 'WON') {
      await prisma.customer.update({
        where: { id: (lead as any).customerId },
        data: {
          role: CustomerRole.CUSTOMER as any,
          convertedFromLeadAt: new Date(),
        } as any,
      });
    }

    await runCoreLeadAutomation({
      actorId: userId,
      leadId: (lead as any).id,
      customerId: (lead as any).customerId,
      ownerId: (lead as any).ownerId ?? userId,
      stage: toPipelineStage((lead as any).pipelineStage || (lead as any).status),
      storeId: user.storeId,
    });

    // Event-driven intelligence recompute
    await recomputeLeadScore((lead as any).id).catch(() => null);
  } catch (error) {
    if ((error as Error).message === 'Customer not found' || (error as Error).message === 'Customer is required') {
      badRequestResponse(res, (error as Error).message);
      return;
    }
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

    const { contentBase64, fileName, importProvider = 'GENERIC' } = req.body as {
      fileName: string;
      contentBase64: string;
      importProvider?: LeadImportProvider;
    };
    const rows = parseLeadImportRows(fileName, contentBase64);

    if (!rows.length) {
      badRequestResponse(res, 'No rows found in import file');
      return;
    }

    let created = 0;
    let failed = 0;
    const errors: { index: number; message: string }[] = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = mapImportRow(rows[i], importProvider);

      try {
        const customerIdFromFile = toOptionalNumber(row.customerId);
        const phone = normalizePhone(row.customerPhone || row.phoneNumber || row.phone);
        const customerName =
          toOptionalString(row.customerName || row.name) ||
          (phone ? `Imported Customer ${phone}` : undefined);

        if (!customerIdFromFile && !phone) {
          throw new Error('Missing customerId or customer phone');
        }

        const nextFollowUpString = toOptionalString(row.nextFollowUp);
        if (nextFollowUpString) {
          const parsedDate = new Date(nextFollowUpString);
          if (Number.isNaN(parsedDate.getTime())) {
            throw new Error('Invalid nextFollowUp date');
          }
        }

        await createLeadService({
          ...(customerIdFromFile
            ? { customerId: customerIdFromFile }
            : {
                customer: {
                  name: customerName || 'Imported Customer',
                  phoneNumber: phone!,
                  ...(toOptionalString(row.customerEmail || row.email)
                    ? { email: toOptionalString(row.customerEmail || row.email) }
                    : {}),
                  ...(toOptionalString(row.customerAddress || row.address)
                    ? { address: toOptionalString(row.customerAddress || row.address) }
                    : {}),
                  ...(toOptionalString(row.customerCity || row.city)
                    ? { city: toOptionalString(row.customerCity || row.city) }
                    : {}),
                },
              }),
          storeId: user.storeId,
          createdById: userId,
          leadSource:
            (toOptionalString(row.leadSource)?.toUpperCase().replace(/[\s-]+/g, '_') as any) ||
            deriveLeadSourceByProvider(importProvider, rows[i]),
          pipelineStage: toPipelineStage(toOptionalString(row.pipelineStage)),
          ownerId: toOptionalNumber(row.ownerId),
          brand: toOptionalString(row.brand),
          model: toOptionalString(row.model),
          color: toOptionalString(row.color),
          inventoryType: normalizeInventoryType(row.inventoryType) as any,
          inventoryId: toOptionalNumber(row.inventoryId),
          phoneVariantId: toOptionalNumber(row.phoneVariantId),
          budgetMin: toOptionalNumber(row.budgetMin),
          budgetMax: toOptionalNumber(row.budgetMax),
          budgetNotes: toOptionalString(row.budgetNotes),
          winReason: toOptionalString(row.winReason),
          lossReason: toOptionalString(row.lossReason),
          purchaseTimeline: (toOptionalString(row.purchaseTimeline)?.toUpperCase().replace(/[\s-]+/g, '_') as any) || undefined,
          isDecisionMaker: parseBoolean(row.isDecisionMaker),
          qualificationNotes: toOptionalString(row.qualificationNotes),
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
      leadSource,
      pipelineStage,
      ownerId,
      preferredPaymentMethod,
      storeId,
      followUpDue,
      overdueOnly,
      unassignedOnly,
      isDecisionMaker,
      purchaseTimeline,
      budgetQualified,
      search,
      inventoryType,
      dateFrom,
      dateTo,
    } = req.query;

    const result = await listLeadsService({
      page: Number(page),
      limit: Number(limit),
      status: status as string,
      leadSource: leadSource as any,
      pipelineStage: pipelineStage ? toPipelineStage(pipelineStage as string) : undefined,
      ownerId: ownerId ? Number(ownerId) : undefined,
      preferredPaymentMethod: preferredPaymentMethod as PreferredPaymentMethodValue | undefined,
      storeId: storeId ? Number(storeId) : undefined,
      followUpDue: followUpDue === 'true',
      overdueOnly: overdueOnly === 'true',
      unassignedOnly: unassignedOnly === 'true',
      isDecisionMaker: parseBoolean(isDecisionMaker),
      purchaseTimeline: (toOptionalString(purchaseTimeline)?.toUpperCase().replace(/[\s-]+/g, '_') as any) || undefined,
      budgetQualified: parseBoolean(budgetQualified),
      search: search as string,
      inventoryType: inventoryType as any,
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
      leadSource,
      pipelineStage,
      ownerId,
      inventoryType,
      storeId,
      preferredPaymentMethod,
      followUpDue,
      overdueOnly,
      unassignedOnly,
      isDecisionMaker,
      purchaseTimeline,
      budgetQualified,
      search,
      dateFrom,
      dateTo,
    } = req.body as {
      format: LeadExportFormat;
      status?: string;
      leadSource?: string;
      pipelineStage?: string;
      ownerId?: number;
      inventoryType?: PrismaInventoryType;
      storeId?: number;
      preferredPaymentMethod?: PreferredPaymentMethodValue;
      followUpDue?: boolean;
      overdueOnly?: boolean;
      unassignedOnly?: boolean;
      isDecisionMaker?: boolean;
      purchaseTimeline?: string;
      budgetQualified?: boolean;
      search?: string;
      dateFrom?: string;
      dateTo?: string;
    };

    const leads = await listLeadsForExportService({
      status,
      leadSource: leadSource as any,
      pipelineStage: pipelineStage ? toPipelineStage(pipelineStage) : undefined,
      ownerId,
      inventoryType: inventoryType as any,
      storeId,
      preferredPaymentMethod,
      followUpDue,
      overdueOnly,
      unassignedOnly,
      isDecisionMaker,
      purchaseTimeline: (toOptionalString(purchaseTimeline)?.toUpperCase().replace(/[\s-]+/g, '_') as any) || undefined,
      budgetQualified,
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
        owner: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        } as any,
        convertedBy: {
          select: {
            id: true,
            name: true,
          },
        } as any,
        followUps: {
          orderBy: { followUpDate: 'desc' },
        },
        NewPhone: true,
        OtherInventory: true,
        phoneVariant: true,
      } as any,
    } as any);

    if (!lead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    const activities = await prisma.customerActivity.findMany({
      where: {
        customerId: lead.customerId,
        OR: [
          {
            entity: 'Lead',
            entityId: leadId,
          },
          {
            entity: 'FollowUp',
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    successResponse(
      res,
      {
        ...lead,
        activities,
      },
      'Lead retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to fetch lead', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const addLeadNote = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const userId = req.user?.id;
    const note = String(req.body.note || '').trim();

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        customerId: true,
      },
    });

    if (!lead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    const [activity] = await prisma.$transaction([
      prisma.customerActivity.create({
        data: {
          customerId: lead.customerId,
          activityType: 'LEAD_NOTE_ADDED',
          entity: 'Lead',
          entityId: lead.id,
          description: note,
        },
      }),
      prisma.customer.update({
        where: { id: lead.customerId },
        data: {
          lastInteraction: new Date(),
        },
      }),
    ]);

    successResponse(res, activity, 'Lead note added successfully');
  } catch (error) {
    errorResponse(res, 'Failed to add lead note', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateLeadStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const requestedStage = toPipelineStage(req.body.status);
    const userId = req.user?.id;
    const lossReason = toOptionalString(req.body.lossReason);
    const winReason = toOptionalString(req.body.winReason);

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

    const existingLead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        customer: {
          select: {
            id: true,
            role: true,
          },
        },
      } as any,
    });

    if (!existingLead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    const currentStage = toPipelineStage((existingLead as any).pipelineStage || existingLead.status);
    const currentIndex = pipelineStageIndex(currentStage);
    const nextIndex = pipelineStageIndex(requestedStage);
    const isBackwardMove = requestedStage !== 'LOST' && nextIndex < currentIndex;

    if (isBackwardMove && user.role === UserRole.EMPLOYEE) {
      badRequestResponse(res, 'Employees can only move a lead forward or mark it lost');
      return;
    }

    if (requestedStage === 'LOST' && !lossReason && !(existingLead as any).lossReason) {
      badRequestResponse(res, 'Loss reason is required when marking a lead as lost');
      return;
    }

    const now = new Date();
    const stageData: Record<string, unknown> = {
      pipelineStage: requestedStage,
      status: requestedStage,
    };

    if (requestedStage === 'CONTACTED' && !(existingLead as any).contactedAt) {
      stageData.contactedAt = now;
    }
    if (requestedStage === 'QUALIFIED' && !(existingLead as any).qualifiedAt) {
      stageData.qualifiedAt = now;
    }
    if (requestedStage === 'PROPOSAL_SENT' && !(existingLead as any).proposalSentAt) {
      stageData.proposalSentAt = now;
    }
    if (requestedStage === 'WON' && !(existingLead as any).wonAt) {
      stageData.wonAt = now;
      stageData.convertedToCustomerAt = (existingLead as any).convertedToCustomerAt || now;
      stageData.convertedById = (existingLead as any).convertedById || userId;
    }
    if (requestedStage === 'LOST' && !(existingLead as any).lostAt) {
      stageData.lostAt = now;
    }
    if (requestedStage === 'WON' && winReason !== undefined) {
      stageData.winReason = winReason || null;
      stageData.lossReason = null;
    }
    if (requestedStage === 'LOST') {
      stageData.lossReason = lossReason || (existingLead as any).lossReason || null;
      if (winReason !== undefined) {
        stageData.winReason = null;
      }
    }

    const lead = await prisma.lead.update({
      where: { id: leadId },
      data: stageData as any,
      include: {
        customer: true,
        owner: {
          select: {
            id: true,
            name: true,
          },
        } as any,
        followUps: {
          orderBy: { followUpDate: 'desc' },
        },
      } as any,
    });

    if (requestedStage === 'WON') {
      await prisma.customer.update({
        where: { id: lead.customerId },
        data: {
          role: CustomerRole.CUSTOMER as any,
          convertedFromLeadAt: (existingLead as any).convertedToCustomerAt || now,
        } as any,
      });
    }

    await prisma.customerActivity.create({
      data: {
        customerId: lead.customerId,
        activityType: 'LEAD_STATUS_UPDATED',
        entity: 'Lead',
        entityId: lead.id,
        description:
          requestedStage === 'LOST' && stageData.lossReason
            ? `Lead pipeline moved from ${currentStage} to ${requestedStage}. Reason: ${stageData.lossReason}`
            : requestedStage === 'WON' && stageData.winReason
              ? `Lead pipeline moved from ${currentStage} to ${requestedStage}. Reason: ${stageData.winReason}`
              : `Lead pipeline moved from ${currentStage} to ${requestedStage}`,
      },
    });

    const ownerId = (lead as any).ownerId ?? userId;
    await runCoreLeadAutomation({
      actorId: userId,
      leadId: lead.id,
      customerId: lead.customerId,
      ownerId,
      stage: requestedStage,
      storeId: user.storeId,
    });

    await recomputeLeadScore(lead.id).catch(() => null);

    successResponse(res, lead, 'Lead status updated');
  } catch (error) {
    errorResponse(res, 'Failed to update lead status', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const updateLead = async (req: Request, res: Response): Promise<void> => {
  try {
    const leadId = Number(req.params.id);
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
      select: { id: true, role: true, storeId: true },
    });

    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store not assigned');
      return;
    }

    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      notFoundResponse(res, 'Lead not found');
      return;
    }

    const requestedOwnerId = req.body.ownerId === null ? null : toOptionalNumber(req.body.ownerId);
    let ownerId = requestedOwnerId;
    if (user.role === UserRole.EMPLOYEE && requestedOwnerId && requestedOwnerId !== userId) {
      badRequestResponse(res, 'Employees can only assign leads to themselves');
      return;
    }
    if (user.role === UserRole.EMPLOYEE && req.body.ownerId !== undefined) {
      ownerId = userId;
    }

    const stageInput = req.body.pipelineStage ? toPipelineStage(req.body.pipelineStage) : undefined;
    const updateData: Record<string, unknown> = {
      ...(req.body.leadSource ? { leadSource: String(req.body.leadSource).toUpperCase().replace(/[\s-]+/g, '_') } : {}),
      ...(stageInput ? { pipelineStage: stageInput, status: stageInput } : {}),
      ...(req.body.budgetMin !== undefined ? { budgetMin: req.body.budgetMin === null ? null : Number(req.body.budgetMin) } : {}),
      ...(req.body.budgetMax !== undefined ? { budgetMax: req.body.budgetMax === null ? null : Number(req.body.budgetMax) } : {}),
      ...(req.body.budgetNotes !== undefined ? { budgetNotes: req.body.budgetNotes || null } : {}),
      ...(req.body.winReason !== undefined ? { winReason: req.body.winReason || null } : {}),
      ...(req.body.lossReason !== undefined ? { lossReason: req.body.lossReason || null } : {}),
      ...(req.body.purchaseTimeline !== undefined
        ? {
            purchaseTimeline: req.body.purchaseTimeline
              ? String(req.body.purchaseTimeline).toUpperCase().replace(/[\s-]+/g, '_')
              : null,
          }
        : {}),
      ...(req.body.isDecisionMaker !== undefined ? { isDecisionMaker: parseBoolean(req.body.isDecisionMaker) ?? null } : {}),
      ...(req.body.qualificationNotes !== undefined ? { qualificationNotes: req.body.qualificationNotes || null } : {}),
      ...(req.body.preferredPaymentMethod !== undefined
        ? { preferredPaymentMethod: req.body.preferredPaymentMethod || null }
        : {}),
      ...(req.body.preferredPaymentBank !== undefined ? { preferredPaymentBank: req.body.preferredPaymentBank || null } : {}),
      ...(req.body.nextFollowUp !== undefined
        ? {
            nextFollowUp: req.body.nextFollowUp ? new Date(req.body.nextFollowUp) : null,
          }
        : {}),
      ...(req.body.ownerId !== undefined ? { ownerId } : {}),
    };

    const now = new Date();
    if (stageInput === 'CONTACTED' && !(lead as any).contactedAt) updateData.contactedAt = now;
    if (stageInput === 'QUALIFIED' && !(lead as any).qualifiedAt) updateData.qualifiedAt = now;
    if (stageInput === 'PROPOSAL_SENT' && !(lead as any).proposalSentAt) updateData.proposalSentAt = now;
    if (stageInput === 'WON' && !(lead as any).wonAt) {
      updateData.wonAt = now;
      updateData.convertedToCustomerAt = (lead as any).convertedToCustomerAt || now;
      updateData.convertedById = (lead as any).convertedById || userId;
      if (req.body.winReason !== undefined) {
        updateData.winReason = req.body.winReason || null;
      }
      updateData.lossReason = null;
    }
    if (stageInput === 'LOST') {
      if (!(lead as any).lostAt) updateData.lostAt = now;
      if (!toOptionalString(req.body.lossReason) && !(lead as any).lossReason) {
        badRequestResponse(res, 'Loss reason is required when marking a lead as lost');
        return;
      }
      updateData.lossReason = toOptionalString(req.body.lossReason) || (lead as any).lossReason || null;
      updateData.winReason = null;
    }

    const updatedLead = await prisma.lead.update({
      where: { id: leadId },
      data: updateData as any,
      include: {
        customer: true,
        owner: {
          select: {
            id: true,
            name: true,
          },
        } as any,
        followUps: {
          orderBy: { followUpDate: 'desc' },
        },
      } as any,
    });

    if (req.body.nextFollowUp) {
      await createAutoFollowUp({
        customerId: updatedLead.customerId,
        leadId: updatedLead.id,
        storeId: user.storeId,
        createdById: userId,
        assignedToId: (updatedLead as any).ownerId ?? userId,
        followUpDate: new Date(req.body.nextFollowUp),
        note: 'Lead follow-up updated from CRM profile',
      });
    }

    if (stageInput === 'WON') {
      await prisma.customer.update({
        where: { id: updatedLead.customerId },
        data: {
          role: CustomerRole.CUSTOMER as any,
          convertedFromLeadAt: (updatedLead as any).convertedToCustomerAt || now,
        } as any,
      });
    }

    if (stageInput) {
      await runCoreLeadAutomation({
        actorId: userId,
        leadId: updatedLead.id,
        customerId: updatedLead.customerId,
        ownerId: (updatedLead as any).ownerId ?? userId,
        stage: stageInput,
        storeId: user.storeId,
      });
      await recomputeLeadScore(updatedLead.id).catch(() => null);
    }

    await prisma.customerActivity.create({
      data: {
        customerId: updatedLead.customerId,
        activityType: 'LEAD_UPDATED',
        entity: 'Lead',
        entityId: updatedLead.id,
        description: 'Lead details updated',
      },
    });

    successResponse(res, updatedLead, 'Lead updated successfully');
  } catch (error) {
    errorResponse(res, 'Failed to update lead', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const runLeadAutomationSweep = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'Unauthorized');
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId, isActive: true },
      select: { id: true, storeId: true },
    });

    if (!user?.storeId) {
      badRequestResponse(res, 'Invalid user or store not assigned');
      return;
    }

    const staleDate = new Date();
    staleDate.setDate(staleDate.getDate() - 30);

    const staleLeads = (await prisma.lead.findMany({
      where: {
        isActive: true,
        updatedAt: { lte: staleDate },
        status: { notIn: ['WON', 'LOST'] },
      },
      select: {
        id: true,
        customerId: true,
        ownerId: true,
        pipelineStage: true,
      } as any,
      take: 50,
    } as any)) as any[];

    for (const lead of staleLeads) {
      await runCoreLeadAutomation({
        actorId: userId,
        leadId: lead.id,
        customerId: lead.customerId,
        ownerId: (lead as any).ownerId ?? userId,
        stage: toPipelineStage((lead as any).pipelineStage || 'CONTACTED'),
        storeId: user.storeId,
        createReengagementTask: true,
      });
    }

    successResponse(res, { processed: staleLeads.length }, 'Lead automation sweep completed');
  } catch (error) {
    errorResponse(res, 'Failed to run lead automation sweep', 500, 'INTERNAL_ERROR', error as Error);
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
