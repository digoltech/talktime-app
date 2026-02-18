/* eslint-disable @typescript-eslint/no-explicit-any */
// Template Controller Tests
import { jest } from '@jest/globals';

import * as templateController from '../../src/controllers/templateController';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleTemplate,
} from '../utils/testHelpers';

// Mock template service
jest.mock('../../src/services/crm/templateService', () => ({
  templateService: {
    create: jest.fn().mockResolvedValue({
      id: 1,
      name: 'test_template',
      displayName: 'Test Template',
      type: 'WHATSAPP',
    }),
    getById: jest.fn().mockResolvedValue({
      id: 1,
      name: 'test_template',
      displayName: 'Test Template',
      type: 'WHATSAPP',
      bodyContent: 'Hello {{name}}',
      whatsappStatus: 'DRAFT',
      _count: { campaigns: 0 },
    }),
    getByName: jest.fn().mockResolvedValue(null),
    list: jest.fn().mockResolvedValue({
      templates: [{ id: 1, name: 'test_template' }],
      total: 1,
      page: 1,
      limit: 15,
      totalPages: 1,
    }),
    update: jest.fn().mockResolvedValue({
      id: 1,
      name: 'test_template',
      displayName: 'Updated Template',
    }),
    delete: jest.fn().mockResolvedValue({ id: 1 }),
    submitForApproval: jest.fn().mockResolvedValue({
      id: 1,
      whatsappTemplateName: 'test_template',
      whatsappStatus: 'PENDING_APPROVAL',
    }),
    getApprovedWhatsAppTemplates: jest.fn().mockResolvedValue([
      { id: 1, name: 'approved_template', whatsappStatus: 'APPROVED' },
    ]),
    duplicate: jest.fn().mockResolvedValue({
      id: 2,
      name: 'test_template_copy',
      displayName: 'Test Template Copy',
    }),
    previewTemplate: jest.fn().mockReturnValue({
      header: undefined,
      body: 'Hello John, check out our offer!',
      footer: undefined,
    }),
  },
}));

describe('TemplateController', () => {
  describe('createTemplate', () => {
    it('should create template and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          name: 'new_template',
          displayName: 'New Template',
          type: 'WHATSAPP',
          bodyContent: 'Hello {{name}}',
        },
      });
      const res = createMockResponse();

      await templateController.createTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Template created successfully' })
      );
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({
        body: { name: 'test', displayName: 'Test', bodyContent: 'Hello' },
      });
      const res = createMockResponse();

      await templateController.createTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 409 if template name already exists', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getByName.mockResolvedValueOnce(sampleTemplate());

      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          name: 'test_template',
          displayName: 'Test Template',
          type: 'WHATSAPP',
          bodyContent: 'Hello',
        },
      });
      const res = createMockResponse();

      await templateController.createTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(409);
    });
  });

  describe('getTemplates', () => {
    it('should return paginated templates list', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      await templateController.getTemplates(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getTemplateById', () => {
    it('should return template by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await templateController.getTemplateById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Template retrieved successfully',
        })
      );
    });

    it('should return 404 if template not found', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(null);

      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      await templateController.getTemplateById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('updateTemplate', () => {
    it('should update template and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { displayName: 'Updated Template' },
      });
      const res = createMockResponse();

      await templateController.updateTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if template not found', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(null);

      const req = createMockRequest({
        params: { id: '999' },
        body: { displayName: 'Updated' },
      });
      const res = createMockResponse();

      await templateController.updateTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteTemplate', () => {
    it('should delete template and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      await templateController.deleteTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if template not found', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(null);

      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      await templateController.deleteTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('submitTemplateForApproval', () => {
    it('should submit template for approval', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(sampleTemplate());

      const req = createMockRequest({
        params: { id: '1' },
        body: { whatsappTemplateName: 'test_template' },
      });
      const res = createMockResponse();

      await templateController.submitTemplateForApproval(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 if template is not WHATSAPP type', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(sampleTemplate({ type: 'EMAIL' }));

      const req = createMockRequest({
        params: { id: '1' },
        body: { whatsappTemplateName: 'test_template' },
      });
      const res = createMockResponse();

      await templateController.submitTemplateForApproval(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if already pending approval', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(
        sampleTemplate({ whatsappStatus: 'PENDING_APPROVAL' })
      );

      const req = createMockRequest({
        params: { id: '1' },
        body: { whatsappTemplateName: 'test_template' },
      });
      const res = createMockResponse();

      await templateController.submitTemplateForApproval(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getApprovedTemplates', () => {
    it('should return approved templates', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1);
      const res = createMockResponse();

      await templateController.getApprovedTemplates(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('duplicateTemplate', () => {
    it('should duplicate template and return 201', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { name: 'new_copy', displayName: 'New Copy' },
      });
      const res = createMockResponse();

      await templateController.duplicateTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 if name/displayName missing', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: {},
      });
      const res = createMockResponse();

      await templateController.duplicateTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 409 if new name already exists', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getByName.mockResolvedValueOnce(sampleTemplate());

      const req = createMockRequest({
        params: { id: '1' },
        body: { name: 'test_template', displayName: 'Test' },
      });
      const res = createMockResponse();

      await templateController.duplicateTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(409);
    });
  });

  describe('previewTemplate', () => {
    it('should return template preview', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(sampleTemplate());

      const req = createMockRequest({
        params: { id: '1' },
        body: { variables: { customer_name: 'John' } },
      });
      const res = createMockResponse();

      await templateController.previewTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          preview: expect.any(Object),
        })
      );
    });

    it('should return 404 if template not found', async () => {
      const { templateService } = require('../../src/services/crm/templateService');
      templateService.getById.mockResolvedValueOnce(null);

      const req = createMockRequest({
        params: { id: '999' },
        body: {},
      });
      const res = createMockResponse();

      await templateController.previewTemplate(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
