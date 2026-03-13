import { Router } from 'express';

import {
  createReservation,
  createWaitlist,
  listReservations,
  listWaitlists,
  updateReservationStatus,
  updateWaitlistStatus,
} from '../controllers/inventoryWorkflowController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  createReservationSchema,
  createWaitlistSchema,
  updateReservationStatusSchema,
  updateWaitlistStatusSchema,
} from '../schemas/inventoryWorkflowSchema';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.get('/reservations', listReservations);
router.post('/reservations', validateRequest({ body: createReservationSchema }), createReservation);
router.patch('/reservations/:id/status', validateRequest({ body: updateReservationStatusSchema }), updateReservationStatus);
router.get('/waitlists', listWaitlists);
router.post('/waitlists', validateRequest({ body: createWaitlistSchema }), createWaitlist);
router.patch('/waitlists/:id/status', validateRequest({ body: updateWaitlistStatusSchema }), updateWaitlistStatus);

export default router;
