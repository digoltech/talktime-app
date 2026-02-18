import { Router } from 'express';

import { getAuditLogs } from '../controllers/auditController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

// Only Admins and Store Managers can view audit logs
router.use(authenticate, authorize(['ADMIN', 'STORE_MANAGER']));

router.get('/', getAuditLogs);

export default router;
