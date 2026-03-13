import { Router } from 'express';

import { completeCustomerJourney, listCustomerJourneys } from '../controllers/customerJourneyController';
import { authenticate, authorize } from '../middlewares/auth';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.get('/', listCustomerJourneys);
router.patch('/:id/complete', completeCustomerJourney);

export default router;
