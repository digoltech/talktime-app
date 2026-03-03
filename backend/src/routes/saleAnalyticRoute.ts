import { Router } from 'express';

import {
  getTotalSales,
  getSalesByMonth,
  getSalesByStore,
  getSalesByBrand,
  getSalesByAllBrands,
  getSalesSummary,
  getSalesTrends,
  getSalesByEmployee,
  getSalesByDate,
  exportSalesAnalyticsReport,
} from '../controllers/salesAnalyticController';
import { authorize, authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.post(
  '/export',
  authorize(['ADMIN', 'STORE_MANAGER', 'EMPLOYEE']),
  exportSalesAnalyticsReport
);

router.get(
  '/total',
  authorize(['ADMIN', 'STORE_MANAGER']),
  // validateRequest({ query: getTotalSalesQuerySchema }),
  getTotalSales
);

router.get(
  '/by-date',
  authorize(['ADMIN', 'STORE_MANAGER']),
  // validateRequest({ query: getSalesByMonthQuerySchema }),
  getSalesByDate
);

router.get(
  '/by-month',
  authorize(['ADMIN', 'STORE_MANAGER']),
  // validateRequest({ query: getSalesByMonthQuerySchema }),
  getSalesByMonth
);

router.get(
  '/by-store',
  authorize(['ADMIN', 'STORE_MANAGER']),
  getSalesByStore
);

router.get(
  '/by-store/:storeId',
  authorize(['ADMIN', 'STORE_MANAGER']),
  // validateRequest({ params: getSalesByStoreParamsSchema }),
  getSalesByStore
);

router.get('/by-brand/:brandName', authorize(['ADMIN', 'STORE_MANAGER']), getSalesByBrand);

router.get('/by-all-brands', authorize(['ADMIN', 'STORE_MANAGER']), getSalesByAllBrands);

router.get('/by-employee', authorize(['ADMIN', 'STORE_MANAGER']), getSalesByEmployee);

router.get('/by-employee/:employeeId', authorize(['ADMIN', 'STORE_MANAGER']), getSalesByEmployee);

router.get('/summary', authorize(['ADMIN', 'STORE_MANAGER']), getSalesSummary);

router.get('/trends', authorize(['ADMIN', 'STORE_MANAGER']), getSalesTrends);

export default router;
