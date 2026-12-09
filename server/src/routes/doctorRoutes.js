import { Router } from 'express';
import { getPatientReports, getPatients } from '../controllers/doctorController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('doctor'));

router.get('/patients', getPatients);
router.get('/patients/:patientId/reports', getPatientReports);

export default router;
