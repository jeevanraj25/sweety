import { Router } from 'express';
import {
  getDailyReport,
  getMonthlyReport,
  getMonthToDateReport,
  getReports,
} from '../controllers/reportController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getReports);
router.get('/daily', getDailyReport);
router.get('/month-to-date', getMonthToDateReport);
router.get('/monthly', getMonthlyReport);

export default router;
