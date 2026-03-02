import express from 'express';

import {
  createFollowUp,
  listFollowUps,
  markFollowUpDone,
  rescheduleFollowUp,
  getTodayFollowUps,
  getOverdueFollowUps,
  getMissedFollowUps,
  getFollowUpsByEmployee,
  getFollowUpSummary,
  exportFollowUps,
} from '../controllers/followUpController';
import { permanentDeleteFollowUp } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';

const router = express.Router();
router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.post('/', createFollowUp);
router.post('/export', exportFollowUps);
router.get('/', listFollowUps);
router.patch('/:id/done', markFollowUpDone);
router.patch('/:id/reschedule', rescheduleFollowUp);
router.get('/today', getTodayFollowUps);
router.get('/overdue', getOverdueFollowUps);
router.get('/missed', getMissedFollowUps);
router.get('/employee/:employeeId', getFollowUpsByEmployee);
router.get('/summary', getFollowUpSummary);

// Permanent delete - ADMIN only
router.delete('/:id/permanent', authorize(['ADMIN']), permanentDeleteFollowUp);

export default router;
