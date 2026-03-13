import { Router } from 'express';

import { getActionCenter, getOpsRules, runOpsAutomationHandler, upsertOpsRules } from '../controllers/opsController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { updateOpsRulesSchema } from '../schemas/opsSchema';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.get('/action-center', getActionCenter);
router.get('/rules', getOpsRules);
router.post('/automation/run', runOpsAutomationHandler);
router.put('/rules', authorize(['ADMIN', 'STORE_MANAGER']), validateRequest({ body: updateOpsRulesSchema }), upsertOpsRules);

export default router;
