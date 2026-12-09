import { Router } from 'express';
import {
  addReading,
  editReading,
  getReading,
  getReadings,
  removeReading,
} from '../controllers/readingController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getReadings);
router.get('/:id', getReading);
router.post('/', addReading);
router.put('/:id', editReading);
router.delete('/:id', removeReading);

export default router;
