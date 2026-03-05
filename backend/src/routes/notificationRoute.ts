import { Router } from 'express';

import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllRead,
  registerDevice,
  unregisterDevice,
} from '../controllers/notificationController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate, authorize(["ADMIN", "EMPLOYEE" , "STORE_MANAGER"]));

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/:id/read', markNotificationRead);
router.patch('/read-all', markAllRead);
router.post('/devices', registerDevice);
router.delete('/devices', unregisterDevice);

export default router;
