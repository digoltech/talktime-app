import { Prisma, TemplateCategory, TemplateStatus } from '@prisma/client';

import { prisma } from '../../configs/database';

interface CreateTemplateInput {
  name: string;
  displayName: string;
  type: string;
  category?: TemplateCategory;
  language?: string;
  headerType?: string;
  headerContent?: string;
  bodyContent: string;
  footerContent?: string;
  variables?: string[];
  sampleValues?: Record<string, string>;
  buttons?: { type: string; text: string; url?: string; phone?: string }[];
  mediaUrl?: string;
  mediaType?: string;
  storeId?: number;
  createdById?: number;
}

interface UpdateTemplateInput {
  displayName?: string;
  category?: TemplateCategory;
  language?: string;
  headerType?: string | null;
  headerContent?: string | null;
  bodyContent?: string;
  footerContent?: string | null;
  variables?: string[];
  sampleValues?: Record<string, string> | null;
  buttons?: { type: string; text: string; url?: string; phone?: string }[] | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  isActive?: boolean;
}

interface ListTemplatesQuery {
  page: number;
  limit: number;
  type?: string;
  category?: TemplateCategory;
  status?: TemplateStatus;
  storeId?: number;
  search?: string;
  isActive?: boolean;
}

export const templateService = {
  /**
   * Create a new message template
   */
  async create(data: CreateTemplateInput) {
    return prisma.messageTemplate.create({
      data: {
        name: data.name,
        displayName: data.displayName,
        type: data.type,
        category: data.category ?? 'MARKETING',
        language: data.language ?? 'en',
        headerType: data.headerType,
        headerContent: data.headerContent,
        bodyContent: data.bodyContent,
        footerContent: data.footerContent,
        variables: data.variables ?? [],
        sampleValues: data.sampleValues ?? Prisma.JsonNull,
        buttons: data.buttons ?? Prisma.JsonNull,
        mediaUrl: data.mediaUrl,
        mediaType: data.mediaType,
        storeId: data.storeId,
        createdById: data.createdById,
        whatsappStatus: 'DRAFT',
      },
    });
  },

  /**
   * Update a template
   */
  async update(id: number, data: UpdateTemplateInput) {
    // Build update data, only include defined fields
    const updateData: Prisma.MessageTemplateUpdateInput = {};

    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.language !== undefined) updateData.language = data.language;
    if (data.headerType !== undefined) updateData.headerType = data.headerType;
    if (data.headerContent !== undefined) updateData.headerContent = data.headerContent;
    if (data.bodyContent !== undefined) updateData.bodyContent = data.bodyContent;
    if (data.footerContent !== undefined) updateData.footerContent = data.footerContent;
    if (data.variables !== undefined) updateData.variables = data.variables;
    if (data.sampleValues !== undefined) {
      updateData.sampleValues = data.sampleValues ?? Prisma.JsonNull;
    }
    if (data.buttons !== undefined) {
      updateData.buttons = data.buttons ?? Prisma.JsonNull;
    }
    if (data.mediaUrl !== undefined) updateData.mediaUrl = data.mediaUrl;
    if (data.mediaType !== undefined) updateData.mediaType = data.mediaType;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    // If content is being updated, reset WhatsApp status to DRAFT
    if (
      data.bodyContent !== undefined ||
      data.headerContent !== undefined ||
      data.footerContent !== undefined ||
      data.buttons !== undefined
    ) {
      updateData.whatsappStatus = 'DRAFT';
      updateData.whatsappTemplateId = null;
      updateData.rejectionReason = null;
    }

    return prisma.messageTemplate.update({
      where: { id },
      data: updateData,
    });
  },

  /**
   * Get template by ID
   */
  async getById(id: number) {
    return prisma.messageTemplate.findUnique({
      where: { id },
      include: {
        _count: {
          select: { campaigns: true },
        },
      },
    });
  },

  /**
   * Get template by name
   */
  async getByName(name: string) {
    return prisma.messageTemplate.findUnique({
      where: { name },
    });
  },

  /**
   * List templates with filters
   */
  async list(query: ListTemplatesQuery) {
    const { page, limit, type, category, status, storeId, search, isActive } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.MessageTemplateWhereInput = {};

    if (type) where.type = type;
    if (category) where.category = category;
    if (status) where.whatsappStatus = status;
    if (storeId) {
      where.OR = [{ storeId }, { storeId: null }]; // Include global and store-specific
    }
    if (isActive !== undefined) where.isActive = isActive;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { displayName: { contains: search, mode: 'insensitive' } },
        { bodyContent: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [templates, total] = await Promise.all([
      prisma.messageTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          displayName: true,
          type: true,
          category: true,
          language: true,
          whatsappStatus: true,
          whatsappTemplateName: true,
          isActive: true,
          storeId: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { campaigns: true },
          },
        },
      }),
      prisma.messageTemplate.count({ where }),
    ]);

    return {
      templates,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  },

  /**
   * Delete template (soft delete)
   */
  async delete(id: number) {
    return prisma.messageTemplate.update({
      where: { id },
      data: { isActive: false },
    });
  },

  /**
   * Permanently delete template
   */
  async permanentDelete(id: number) {
    return prisma.messageTemplate.delete({
      where: { id },
    });
  },

  /**
   * Submit template for WhatsApp approval
   * This sets the status to PENDING_APPROVAL
   * The actual submission to Meta API would be done by the WhatsApp worker
   */
  async submitForApproval(id: number, whatsappTemplateName: string) {
    return prisma.messageTemplate.update({
      where: { id },
      data: {
        whatsappTemplateName,
        whatsappStatus: 'PENDING_APPROVAL',
        rejectionReason: null,
      },
    });
  },

  /**
   * Update WhatsApp approval status (called by webhook or worker)
   */
  async updateWhatsAppStatus(
    id: number,
    status: TemplateStatus,
    whatsappTemplateId?: string,
    rejectionReason?: string
  ) {
    return prisma.messageTemplate.update({
      where: { id },
      data: {
        whatsappStatus: status,
        whatsappTemplateId: whatsappTemplateId ?? undefined,
        rejectionReason: rejectionReason ?? undefined,
      },
    });
  },

  /**
   * Get approved WhatsApp templates for a store
   */
  async getApprovedWhatsAppTemplates(storeId?: number) {
    const where: Prisma.MessageTemplateWhereInput = {
      type: 'WHATSAPP',
      whatsappStatus: 'APPROVED',
      isActive: true,
    };

    if (storeId) {
      where.OR = [{ storeId }, { storeId: null }];
    }

    return prisma.messageTemplate.findMany({
      where,
      orderBy: { displayName: 'asc' },
      select: {
        id: true,
        name: true,
        displayName: true,
        category: true,
        language: true,
        whatsappTemplateName: true,
        whatsappTemplateId: true,
        headerType: true,
        bodyContent: true,
        variables: true,
        buttons: true,
      },
    });
  },

  /**
   * Duplicate a template
   */
  async duplicate(id: number, newName: string, newDisplayName: string) {
    const original = await prisma.messageTemplate.findUnique({
      where: { id },
    });

    if (!original) {
      throw new Error('Template not found');
    }

    return prisma.messageTemplate.create({
      data: {
        name: newName,
        displayName: newDisplayName,
        type: original.type,
        category: original.category,
        language: original.language,
        headerType: original.headerType,
        headerContent: original.headerContent,
        bodyContent: original.bodyContent,
        footerContent: original.footerContent,
        variables: original.variables,
        sampleValues: original.sampleValues ?? Prisma.JsonNull,
        buttons: original.buttons ?? Prisma.JsonNull,
        mediaUrl: original.mediaUrl,
        mediaType: original.mediaType,
        storeId: original.storeId,
        createdById: original.createdById,
        whatsappStatus: 'DRAFT', // Always start as draft
      },
    });
  },

  /**
   * Preview template with variables replaced
   */
  previewTemplate(
    template: { bodyContent: string; headerContent?: string | null; footerContent?: string | null },
    variables: Record<string, string>
  ) {
    let body = template.bodyContent;
    let header = template.headerContent ?? '';
    let footer = template.footerContent ?? '';

    // Replace {{variable}} placeholders with actual values
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      body = body.replace(placeholder, value);
      header = header.replace(placeholder, value);
      footer = footer.replace(placeholder, value);
    }

    return {
      header: header || undefined,
      body,
      footer: footer || undefined,
    };
  },
};
