import { pool } from '../db/pool.js';
import { listReadings } from './readingService.js';
import { getReportsForDate } from './reportService.js';

async function ensureAssignedPatient(doctorId, patientId) {
  const id = Number(patientId);
  if (!Number.isInteger(id) || id <= 0) {
    throw Object.assign(new Error('Invalid patient ID.'), { status: 400 });
  }

  const assignedRes = await pool.query(
    `SELECT u.id, u.name, u.email, dp.assigned_at
     FROM doctor_patients dp
     INNER JOIN users u ON u.id = dp.patient_id
     WHERE dp.doctor_id = $1 AND dp.patient_id = $2 AND u.role = 'patient'`,
    [doctorId, id]
  );

  const row = assignedRes.rows[0];
  if (!row) {
    throw Object.assign(new Error('This patient is not assigned to you.'), { status: 403 });
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    assignedAt: row.assigned_at,
  };
}

export async function listAssignedPatients(doctorId) {
  const result = await pool.query(
    `SELECT
       u.id,
       u.name,
       u.email,
       dp.assigned_at,
       COUNT(r.id)::int AS total_readings,
       MAX(r.reading_date) AS latest_reading_date
     FROM doctor_patients dp
     INNER JOIN users u ON u.id = dp.patient_id
     LEFT JOIN readings r ON r.user_id = u.id
     WHERE dp.doctor_id = $1 AND u.role = 'patient'
     GROUP BY u.id, u.name, u.email, dp.assigned_at
     ORDER BY u.name ASC`,
    [doctorId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    assignedAt: row.assigned_at,
    totalReadings: row.total_readings ?? 0,
    latestReadingDate: row.latest_reading_date ?? null,
  }));
}

export async function getAssignedPatientReports(doctorId, patientId, dateParam) {
  const patient = await ensureAssignedPatient(doctorId, patientId);
  const reportsData = await getReportsForDate(patient.id, dateParam);

  return {
    patient,
    ...reportsData,
  };
}

export async function getAssignedPatientReadings(doctorId, patientId, filters = {}) {
  const patient = await ensureAssignedPatient(doctorId, patientId);
  const readingsData = await listReadings(patient.id, filters);

  return {
    patient,
    ...readingsData,
  };
}
