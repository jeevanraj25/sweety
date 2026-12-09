import { Router } from 'express';
import {
  getPatientReadings,
  getPatientReports,
  getPatients,
} from '../controllers/doctorController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('doctor'));

router.get('/patients', getPatients);
router.get('/patients/:patientId/reports', getPatientReports);
router.get('/patients/:patientId/readings', getPatientReadings);

export default router;
