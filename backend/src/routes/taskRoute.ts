// routes/taskRoutes.ts

import express from 'express';

import {
  addTask,
  updateTask,
  resolveTask,
  deleteTask,
  getAllTasks,
  getTaskById,
} from '../controllers/taskController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  addTaskBodySchema,
  updateTaskBodySchema,
  resolveTaskBodySchema,
  updateTaskParamsSchema,
  resolveTaskParamsSchema,
  deleteTaskParamsSchema,
  getAllTasksQuerySchema,
  getTaskByIdParamsSchema,
} from '../schemas/taskSchema';

const router = express.Router();

router.use(authenticate);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: addTaskBodySchema }),
  addTask
);

router.patch(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    params: updateTaskParamsSchema,
    body: updateTaskBodySchema,
  }),
  updateTask
);

router.patch(
  '/resolve/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({
    params: resolveTaskParamsSchema,
    body: resolveTaskBodySchema,
  }),
  resolveTask
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: deleteTaskParamsSchema }),
  deleteTask
);

router.get(
  '/',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ query: getAllTasksQuerySchema }),
  getAllTasks
);

router.get(
  '/:id',
  authorize(['ADMIN', 'STORE_MANAGER']),
  validateRequest({ params: getTaskByIdParamsSchema }),
  getTaskById
);

export default router;
