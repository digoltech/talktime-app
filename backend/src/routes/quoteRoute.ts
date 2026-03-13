import { Router } from 'express';

import { createQuote, listQuotes, updateQuoteStatus } from '../controllers/quoteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { createQuoteSchema, updateQuoteStatusSchema } from '../schemas/quoteSchema';

const router = Router();

router.use(authenticate, authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']));

router.get('/', listQuotes);
router.post('/', validateRequest({ body: createQuoteSchema }), createQuote);
router.patch('/:id/status', validateRequest({ body: updateQuoteStatusSchema }), updateQuoteStatus);

export default router;
