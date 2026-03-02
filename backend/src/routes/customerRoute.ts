import express from 'express';

import {
  createCustomer,
  updateCustomer,
  deleteCustomer,
  exportCustomers,
  getCustomerById,
  getCustomers,
} from '../controllers/customerController';
import { permanentDeleteCustomer } from '../controllers/permanentDeleteController';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import {
  createCustomerBodySchema,
  updateCustomerBodySchema,
  customerParamsSchema,
  exportCustomersSchema,
  getCustomersQuerySchema,
} from '../schemas/customerSchema';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ query: getCustomersQuerySchema }),
  getCustomers
);

router.post(
  '/export',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: exportCustomersSchema }),
  exportCustomers
);

router.post(
  '/add',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ body: createCustomerBodySchema }),
  createCustomer
);

router.patch(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: customerParamsSchema, body: updateCustomerBodySchema }),
  updateCustomer
);

router.delete(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: customerParamsSchema }),
  deleteCustomer
);

// Permanent delete - ADMIN only
router.delete(
  '/:id/permanent',
  authorize(['ADMIN']),
  validateRequest({ params: customerParamsSchema }),
  permanentDeleteCustomer
);


router.get(
  '/:id',
  authorize(['ADMIN', 'EMPLOYEE', 'STORE_MANAGER']),
  validateRequest({ params: customerParamsSchema }),
  getCustomerById
);

export default router;
