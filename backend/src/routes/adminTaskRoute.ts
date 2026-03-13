import { Router } from 'express';

import { bulkUpdateTasks, deleteTask, getMyStoreTasks, getTaskBoard, updateTask } from '../controllers/adminTaskController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// All routes require auth and Admin/Manager role
router.use(authenticate, authorize(['ADMIN', 'STORE_MANAGER']));

router.get('/', getMyStoreTasks);
router.get('/board', getTaskBoard);
router.patch('/bulk', bulkUpdateTasks);
router.patch('/:id', updateTask);
router.delete('/:id', deleteTask);

export default router;
