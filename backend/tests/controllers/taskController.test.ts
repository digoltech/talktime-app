/* eslint-disable @typescript-eslint/no-explicit-any */

// Task Controller Tests
import * as taskController from '../../src/controllers/taskController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  createAuthenticatedRequest,
  sampleUser,
  sampleStore,
} from '../utils/testHelpers';

const sampleTask = (overrides = {}) => ({
  id: 1,
  title: 'Test Task',
  description: 'Task description',
  priority: 'MEDIUM',
  status: 'PENDING',
  storeId: 1,
  createdById: 1,
  assignedToId: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('TaskController', () => {
  describe('addTask', () => {
    it('should create task and return 201', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        body: {
          title: 'New Task',
          description: 'Task description',
          priority: 'HIGH',
          assignedToId: 2,
          storeId: 1, // Explicitly provide storeId
        },
      });
      const res = createMockResponse();

      prismaMock.user.findUnique.mockResolvedValue(sampleUser() as any);
      prismaMock.store.findUnique.mockResolvedValue(sampleStore() as any); // Mock store lookup
      prismaMock.task.create.mockResolvedValue(sampleTask() as any);

      await taskController.addTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 401 if user not authenticated', async () => {
      const req = createMockRequest({ body: { title: 'Test' } });
      const res = createMockResponse();

      await taskController.addTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe('updateTask', () => {
    it('should update task and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { title: 'Updated Task' },
      });
      const res = createMockResponse();

      prismaMock.task.findUnique.mockResolvedValue(sampleTask() as any);
      prismaMock.task.update.mockResolvedValue({
        ...sampleTask(),
        title: 'Updated Task',
      } as any);

      await taskController.updateTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if task not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { title: 'Test' },
      });
      const res = createMockResponse();

      prismaMock.task.findUnique.mockResolvedValue(null);

      await taskController.updateTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('resolveTask', () => {
    it('should resolve task and return 200', async () => {
      const req = createAuthenticatedRequest(1, 'ADMIN', 1, {
        params: { id: '1' },
        body: { status: 'RESOLVED', adminComment: 'Completed successfully' },
      });
      const res = createMockResponse();

      prismaMock.task.findUnique.mockResolvedValue(sampleTask() as any);
      prismaMock.task.update.mockResolvedValue({
        ...sampleTask(),
        status: 'RESOLVED',
      } as any);

      await taskController.resolveTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('deleteTask', () => {
    it('should delete task and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.task.delete.mockResolvedValue(sampleTask() as any);

      await taskController.deleteTask(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getAllTasks', () => {
    it('should return paginated tasks', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.task.findMany.mockResolvedValue([sampleTask()] as any);
      prismaMock.task.count.mockResolvedValue(1);

      await taskController.getAllTasks(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getTaskById', () => {
    it('should return task by id', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.task.findUnique.mockResolvedValue(sampleTask() as any);

      await taskController.getTaskById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('should return 404 if task not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.task.findUnique.mockResolvedValue(null);

      await taskController.getTaskById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });
});
