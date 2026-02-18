/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma, TaskPriority, TaskStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { getUpdatedFields } from '../utils/getUpdatedFields';

export const addTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      title,
      description,
      priority,
      status,
      assignedToId,
      storeId,
      relatedEntity,
      relatedId,
      dueDate,
    } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId, isActive: true } });
    if (!user) {
      res.status(400).json({ message: 'Invalid or inactive user' });
      return;
    }

    if (storeId) {
      const store = await prisma.store.findUnique({ where: { id: storeId, isActive: true } });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    if (assignedToId) {
      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId, isActive: true, role: { in: ['ADMIN', 'STORE_MANAGER'] } },
      });
      if (!assignee) {
        res.status(400).json({ message: 'Invalid assignee ID or not an admin/manager' });
        return;
      }
    }

    // Optional: Validate relatedEntity and relatedId if provided
    if (relatedEntity && relatedId) {
      let entityExists = false;
      switch (relatedEntity) {
        case 'DiscountRequest': {
          const discountRequest = await prisma.discountRequest.findUnique({
            where: { id: relatedId },
          });
          entityExists = !!discountRequest;
          break;
        }
        case 'OldPhone': {
          const oldPhone = await prisma.oldPhone.findUnique({ where: { id: relatedId } });
          entityExists = !!oldPhone;
          break;
        }
        default:
          res.status(400).json({ message: 'Invalid related entity type' });
          return;
      }
      if (!entityExists) {
        res.status(400).json({ message: 'Invalid related ID for the given entity' });
        return;
      }
    }

    const task = await prisma.task.create({
      data: {
        title,
        description: description ?? undefined,
        priority: priority ?? TaskPriority.MEDIUM,
        status: status ?? TaskStatus.PENDING,
        createdById: userId,
        assignedToId: assignedToId ?? undefined,
        storeId: storeId ?? undefined,
        relatedEntity: relatedEntity ?? undefined,
        relatedId: relatedId ?? undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
      },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        assignedTo: { select: { id: true, name: true, role: true } },
        store: { select: { id: true, name: true } },
      },
    });

    if (!task) {
      res.status(500).json({ message: 'Failed to add task, please try again' });
      return;
    }

    res.status(201).json({
      message: 'Task added successfully',
      task: {
        id: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        createdBy: task.createdBy,
        assignedTo: task.assignedTo,
        store: task.store,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const updateTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      priority,
      status,
      assignedToId,
      storeId,
      relatedEntity,
      relatedId,
      dueDate,
    } = req.body;

    const taskId = Number(id);

    const task = await prisma.task.findUnique({
      where: { id: taskId, isActive: true },
    });

    if (!task) {
      res.status(404).json({ message: 'Task not found or inactive' });
      return;
    }

    if (storeId !== undefined) {
      const store = await prisma.store.findUnique({ where: { id: storeId, isActive: true } });
      if (!store) {
        res.status(400).json({ message: 'Invalid or inactive store ID' });
        return;
      }
    }

    if (assignedToId !== undefined) {
      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId ?? 0, isActive: true, role: { in: ['ADMIN', 'STORE_MANAGER'] } },
      });
      if (assignedToId !== null && !assignee) {
        res.status(400).json({ message: 'Invalid assignee ID or not an admin/manager' });
        return;
      }
    }

    // Optional: Validate relatedEntity and relatedId if provided
    if (relatedEntity !== undefined || relatedId !== undefined) {
      const ent = relatedEntity ?? task.relatedEntity;
      const rid = relatedId ?? task.relatedId;
      if (ent && rid) {
        let entityExists = false;
        switch (ent) {
          case 'DiscountRequest': {
            const discountRequest = await prisma.discountRequest.findUnique({ where: { id: rid } });
            entityExists = !!discountRequest;
            break;
          }
          case 'OldPhone': {
            const oldPhone = await prisma.oldPhone.findUnique({ where: { id: rid } });
            entityExists = !!oldPhone;
            break;
          }
          // Add more cases
          default:
            res.status(400).json({ message: 'Invalid related entity type' });
            return;
        }
        if (!entityExists) {
          res.status(400).json({ message: 'Invalid related ID for the given entity' });
          return;
        }
      }
    }

    const originalInput = {
      title: task.title,
      description: task.description,
      priority: task.priority,
      status: task.status,
      assignedToId: task.assignedToId,
      storeId: task.storeId,
      relatedEntity: task.relatedEntity,
      relatedId: task.relatedId,
      dueDate: task.dueDate,
    };

    const newInput: Record<string, any> = {};
    if (title !== undefined) newInput.title = title;
    if (description !== undefined) newInput.description = description;
    if (priority !== undefined) newInput.priority = priority;
    if (status !== undefined) newInput.status = status;
    if (assignedToId !== undefined) newInput.assignedToId = assignedToId ?? null;
    if (storeId !== undefined) newInput.storeId = storeId ?? null;
    if (relatedEntity !== undefined) newInput.relatedEntity = relatedEntity ?? null;
    if (relatedId !== undefined) newInput.relatedId = relatedId ?? null;
    if (dueDate !== undefined) newInput.dueDate = dueDate ? new Date(dueDate) : null;

    const updatedFields = getUpdatedFields(originalInput, newInput);

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: newInput,
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        assignedTo: { select: { id: true, name: true, role: true } },
        store: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({
      message: 'Task updated successfully',
      updatedFields,
      task: {
        id: updatedTask.id,
        title: updatedTask.title,
        priority: updatedTask.priority,
        status: updatedTask.status,
        createdBy: updatedTask.createdBy,
        assignedTo: updatedTask.assignedTo,
        store: updatedTask.store,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const resolveTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, adminComment } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const task = await prisma.task.findUnique({
      where: { id: Number(id), isActive: true },
    });

    if (!task) {
      res.status(404).json({ message: 'Task not found or inactive' });
      return;
    }

    if (task.status !== TaskStatus.PENDING && task.status !== TaskStatus.IN_PROGRESS) {
      res.status(400).json({ message: 'Task can only be resolved if pending or in progress' });
      return;
    }

    const updateData: any = {
      status,
      adminComment: adminComment ?? undefined,
      resolvedAt: new Date(),
    };

    if (![TaskStatus.RESOLVED, TaskStatus.REJECTED].includes(status)) {
      res.status(400).json({ message: 'Invalid status for resolution' });
      return;
    }

    const updatedTask = await prisma.task.update({
      where: { id: Number(id) },
      data: updateData,
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        assignedTo: { select: { id: true, name: true, role: true } },
        store: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({
      message: `Task resolved successfully`,
      task: {
        id: updatedTask.id,
        status: updatedTask.status,
        adminComment: updatedTask.adminComment,
        resolvedAt: updatedTask.resolvedAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const deleteTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id: Number(id) },
    });
    if (!task) {
      res.status(404).json({ message: 'Task not found' });
      return;
    }

    await prisma.task.update({
      where: { id: Number(id) },
      data: { isActive: false },
    });

    res.status(200).json({ message: `Task deactivated successfully` });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getAllTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      page = '1',
      limit = '15',
      search,
      priority,
      status,
      storeId,
      createdById,
      assignedToId,
      isActive,
    } = req.query as {
      page?: string;
      limit?: string;
      search?: string;
      priority?: string;
      status?: string;
      storeId?: string;
      createdById?: string;
      assignedToId?: string;
      isActive?: string;
    };

    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const where: Prisma.TaskWhereInput = { isActive: true };

    if (search) {
      const keywords = search.trim().split(/\s+/);
      where.AND = keywords.map((word) => ({
        OR: [
          { title: { contains: word, mode: 'insensitive' } },
          { description: { contains: word, mode: 'insensitive' } },
        ],
      }));
    }

    if (priority && priority.trim().length > 0) {
      const requestedPriorities = priority
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof TaskPriority => s in TaskPriority)
        .map((s) => TaskPriority[s]);
      if (requestedPriorities.length > 0) {
        where.priority = { in: requestedPriorities };
      }
    }

    if (status && status.trim().length > 0) {
      const requestedStatuses = status
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is keyof typeof TaskStatus => s in TaskStatus)
        .map((s) => TaskStatus[s]);
      if (requestedStatuses.length > 0) {
        where.status = { in: requestedStatuses };
      }
    }

    if (storeId) where.storeId = Number(storeId);
    if (createdById) where.createdById = Number(createdById);
    if (assignedToId) where.assignedToId = Number(assignedToId);
    if (isActive) where.isActive = isActive === 'true';

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: limitNumber,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          priority: true,
          status: true,
          dueDate: true,
          createdBy: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
          store: { select: { id: true, name: true } },
          createdAt: true,
        },
      }),
      prisma.task.count({ where }),
    ]);

    res.status(200).json({
      message: 'Tasks retrieved successfully',
      tasks,
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getTaskById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        title: true,
        description: true,
        priority: true,
        status: true,
        dueDate: true,
        resolvedAt: true,
        adminComment: true,
        relatedEntity: true,
        relatedId: true,
        createdBy: { select: { id: true, name: true, role: true } },
        assignedTo: { select: { id: true, name: true, role: true } },
        store: { select: { id: true, name: true } },
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!task) {
      res.status(404).json({ message: 'Task not found or inactive' });
      return;
    }

    res.status(200).json({ message: 'Task retrieved successfully', task });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};
