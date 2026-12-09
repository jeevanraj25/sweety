import { pool } from '../db/pool.js';
import { getReportsForDate } from './reportService.js';

export async function listAssignedPatients(doctorId) {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, dp.assigned_at
     FROM doctor_patients dp
     INNER JOIN users u ON u.id = dp.patient_id
     WHERE dp.doctor_id = $1 AND u.role = 'patient'
     ORDER BY u.name ASC`,
    [doctorId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    assignedAt: row.assigned_at,
  }));
}

export async function getAssignedPatientReports(doctorId, patientId, dateParam) {
  const id = Number(patientId);
  if (!Number.isInteger(id) || id <= 0) {
    throw Object.assign(new Error('Invalid patient ID.'), { status: 400 });
  }

  const assignedRes = await pool.query(
    `SELECT u.id, u.name, u.email
     FROM doctor_patients dp
     INNER JOIN users u ON u.id = dp.patient_id
     WHERE dp.doctor_id = $1 AND dp.patient_id = $2 AND u.role = 'patient'`,
    [doctorId, id]
  );

  const patient = assignedRes.rows[0];
  if (!patient) {
    throw Object.assign(new Error('This patient is not assigned to you.'), { status: 403 });
  }

  const reportsData = await getReportsForDate(patient.id, dateParam);

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      email: patient.email,
    },
    ...reportsData,
  };
}
