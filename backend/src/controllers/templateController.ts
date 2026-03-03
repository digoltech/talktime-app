import type { Request, Response } from 'express';

import { templateService } from '../services/crm/templateService';
import {
  successResponse,
  createdResponse,
  notFoundResponse,
  errorResponse,
  conflictResponse,
  badRequestResponse,
  paginatedResponse,
  unauthorizedResponse,
} from '../utils/apiResponse';
import { buildExportPayload } from '../utils/exportFile';
import { scheduleTemplateApproval } from '../services/whatsappSimulatorService';

/**
 * Create a new message template
 */
export const createTemplate = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      unauthorizedResponse(res, 'User not authenticated');
      return;
    }

    const {
      name,
      displayName,
      type,
      category,
      language,
      headerType,
      headerContent,
      bodyContent,
      footerContent,
      variables,
      sampleValues,
      buttons,
      mediaUrl,
      mediaType,
      storeId,
    } = req.body;

    // Check if template name already exists
    const existing = await templateService.getByName(name);
    if (existing) {
      conflictResponse(res, 'Template with this name already exists');
      return;
    }

    const template = await templateService.create({
      name,
      displayName,
      type,
      category,
      language,
      headerType,
      headerContent,
      bodyContent,
      footerContent,
      variables,
      sampleValues,
      buttons,
      mediaUrl,
      mediaType,
      storeId: storeId ?? req.user?.storeId,
      createdById: userId,
    });

    createdResponse(res, template, 'Template created successfully');
  } catch (error) {
    errorResponse(res, 'Failed to create template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Get all templates with pagination and filters
 */
export const getTemplates = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      type,
      category,
      status,
      storeId,
      search,
      isActive,
    } = req.query as {
      page?: string;
      limit?: string;
      type?: string;
      category?: string;
      status?: string;
      storeId?: string;
      search?: string;
      isActive?: string;
    };

    const result = await templateService.list({
      page: Number(page),
      limit: Number(limit),
      type: type as 'WHATSAPP' | 'EMAIL' | 'PUSH' | 'SMS' | undefined,
      category: category as 'MARKETING' | 'UTILITY' | 'AUTHENTICATION' | undefined,
      status: status as 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | undefined,
      storeId: storeId ? Number(storeId) : undefined,
      search,
      isActive: isActive ? isActive === 'true' : undefined,
    });

    paginatedResponse(
      res,
      result.templates,
      {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
      'Templates retrieved successfully'
    );
  } catch (error) {
    errorResponse(res, 'Failed to fetch templates', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Get a single template by ID
 */
export const getTemplateById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    const template = await templateService.getById(id);

    if (!template) {
      notFoundResponse(res, 'Template not found');
      return;
    }

    successResponse(res, template, 'Template retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Update a template
 */
export const updateTemplate = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    // Check if template exists
    const existing = await templateService.getById(id);
    if (!existing) {
      notFoundResponse(res, 'Template not found');
      return;
    }

    // If template is already approved, warn about changes
    if (existing.whatsappStatus === 'APPROVED' && req.body.bodyContent) {
      // Content changed - will reset to DRAFT
      console.info(`Template ${id} content changed - resetting WhatsApp status to DRAFT`);
    }

    const template = await templateService.update(id, req.body);

    successResponse(res, template, 'Template updated successfully');
  } catch (error) {
    errorResponse(res, 'Failed to update template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Delete a template (soft delete)
 */
export const deleteTemplate = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);

    const existing = await templateService.getById(id);
    if (!existing) {
      notFoundResponse(res, 'Template not found');
      return;
    }

    await templateService.delete(id);

    successResponse(res, { id }, 'Template deleted successfully');
  } catch (error) {
    errorResponse(res, 'Failed to delete template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Submit template for WhatsApp approval
 */
export const submitTemplateForApproval = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { whatsappTemplateName } = req.body;

    const existing = await templateService.getById(id);
    if (!existing) {
      notFoundResponse(res, 'Template not found');
      return;
    }

    if (existing.type !== 'WHATSAPP') {
      badRequestResponse(res, 'Only WHATSAPP type templates can be submitted for approval');
      return;
    }

    if (existing.whatsappStatus === 'PENDING_APPROVAL') {
      badRequestResponse(res, 'Template is already pending approval');
      return;
    }

    const template = await templateService.submitForApproval(id, whatsappTemplateName);
    void scheduleTemplateApproval(id);

    successResponse(
      res,
      template,
      'Template submitted for approval. Note: Actual submission to Meta API will be processed by the worker.'
    );
  } catch (error) {
    errorResponse(res, 'Failed to submit template for approval', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Get approved WhatsApp templates for selection
 */
export const getApprovedTemplates = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = req.user?.storeId;

    const templates = await templateService.getApprovedWhatsAppTemplates(storeId ?? undefined);

    successResponse(res, templates, 'Approved templates retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch approved templates', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Duplicate a template
 */
export const duplicateTemplate = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { name, displayName } = req.body;

    if (!name || !displayName) {
      badRequestResponse(res, 'name and displayName are required for duplication');
      return;
    }

    // Check if new name already exists
    const existingName = await templateService.getByName(name);
    if (existingName) {
      conflictResponse(res, 'Template with this name already exists');
      return;
    }

    const template = await templateService.duplicate(id, name, displayName);

    createdResponse(res, template, 'Template duplicated successfully');
  } catch (error) {
    if ((error as Error).message === 'Template not found') {
      notFoundResponse(res, 'Template not found');
      return;
    }
    errorResponse(res, 'Failed to duplicate template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

/**
 * Preview template with sample values
 */
export const previewTemplate = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { variables } = req.body;

    const template = await templateService.getById(id);
    if (!template) {
      notFoundResponse(res, 'Template not found');
      return;
    }

    // Use provided variables or sample values from template
    const varsToUse = variables || (template.sampleValues as Record<string, string>) || {};

    const preview = templateService.previewTemplate(
      {
        bodyContent: template.bodyContent,
        headerContent: template.headerContent,
        footerContent: template.footerContent,
      },
      varsToUse
    );

    successResponse(
      res,
      {
        template: {
          id: template.id,
          name: template.name,
          displayName: template.displayName,
        },
        preview,
        variables: template.variables,
        usedValues: varsToUse,
      },
      'Template preview generated'
    );
  } catch (error) {
    errorResponse(res, 'Failed to preview template', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const exportTemplates = async (req: Request, res: Response): Promise<void> => {
  try {
    const { format, search, status, storeId } = req.body as {
      format: 'csv' | 'xlsx' | 'json';
      search?: string;
      status?: string;
      storeId?: number;
    };

    const scopedStoreId =
      req.user?.role === 'ADMIN' ? (storeId ? Number(storeId) : undefined) : req.user?.storeId ?? undefined;

    const templates = await templateService.list({
      page: 1,
      limit: 5000,
      status: status as 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | undefined,
      storeId: scopedStoreId,
      search: search?.trim() || undefined,
    });

    const rows = templates.templates.map(item => ({
      templateId: item.id,
      name: item.name,
      displayName: item.displayName,
      type: item.type,
      category: item.category,
      language: item.language,
      whatsappStatus: item.whatsappStatus,
      storeId: item.storeId ?? '',
      isActive: item.isActive,
      createdAt: new Date(item.createdAt).toISOString(),
      updatedAt: new Date(item.updatedAt).toISOString(),
    }));

    successResponse(res, buildExportPayload(rows, format, 'templates-export'), 'Templates exported successfully');
  } catch (error) {
    errorResponse(res, 'Failed to export templates', 500, 'INTERNAL_ERROR', error as Error);
  }
};
