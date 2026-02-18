import express from 'express';

import { syncInventory, syncSales } from '../controllers/syncController';

const router = express.Router();

router.post('/inventory', syncInventory);
router.post('/sales', syncSales);

export default router;
