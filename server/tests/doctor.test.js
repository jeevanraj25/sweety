import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUsers = [];
const mockAssignments = [];
const mockReadings = [];

const SLOT_ORDER = {
  'Morning (fasting)': 1,
  'After breakfast': 2,
  'After lunch': 3,
  'After dinner': 4,
};

vi.mock('../src/db/pool.js', () => ({
  pool: {
    query: vi.fn(async (sql, params = []) => {
      if (sql.includes('FROM doctor_patients dp') && sql.includes('dp.patient_id = $2')) {
        const [doctorId, patientId] = params;
        const assigned = mockAssignments.some(
          (a) => a.doctor_id === doctorId && a.patient_id === patientId
        );
        if (!assigned) return { rows: [] };
        const patient = mockUsers.find((u) => u.id === patientId && u.role === 'patient');
        return { rows: patient ? [{ id: patient.id, name: patient.name, email: patient.email }] : [] };
      }

      if (sql.includes('FROM doctor_patients dp') && sql.includes('WHERE dp.doctor_id = $1')) {
        const [doctorId] = params;
        const rows = mockAssignments
          .filter((a) => a.doctor_id === doctorId)
          .map((a) => {
            const u = mockUsers.find((usr) => usr.id === a.patient_id && usr.role === 'patient');
            return u ? { id: u.id, name: u.name, email: u.email, assigned_at: a.assigned_at } : null;
          })
          .filter(Boolean)
          .sort((a, b) => a.name.localeCompare(b.name));
        return { rows };
      }

      if (sql.includes('SELECT id, name, email, role') && sql.includes('FROM users')) {
        const [email] = params;
        return { rows: mockUsers.filter((u) => u.email === email) };
      }

      if (sql.includes('SELECT doctor_id') && sql.includes('FROM doctor_patients')) {
        const [doctorId, patientId] = params;
        return {
          rows: mockAssignments.filter(
            (a) => a.doctor_id === doctorId && a.patient_id === patientId
          ),
        };
      }

      if (sql.includes('INSERT INTO doctor_patients')) {
        const [doctorId, patientId] = params;
        const assignedAt = new Date().toISOString();
        mockAssignments.push({ doctor_id: doctorId, patient_id: patientId, assigned_at: assignedAt });
        return { rows: [{ assigned_at: assignedAt }] };
      }

      if (sql.includes('FROM readings') && sql.includes('user_id = $1')) {
        const [userId, startDate, endDate] = params;
        const rows = mockReadings
          .filter(
            (r) =>
              r.user_id === userId &&
              r.reading_date >= startDate &&
              r.reading_date <= endDate
          )
          .sort((a, b) => {
            if (a.reading_date !== b.reading_date) {
              return a.reading_date.localeCompare(b.reading_date);
            }
            return (SLOT_ORDER[a.slot] || 99) - (SLOT_ORDER[b.slot] || 99);
          });
        return { rows };
      }

      return { rows: [] };
    }),
  },
}));

const { createApp } = await import('../src/app.js');

function tokenFor(userId, role = 'patient') {
  return jwt.sign(
    { sub: String(userId), email: `user${userId}@sweety.app`, role },
    process.env.JWT_SECRET
  );
}

describe('Doctor API (/api/doctor)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    mockUsers.length = 0;
    mockAssignments.length = 0;
    mockReadings.length = 0;

    mockUsers.push(
      { id: 1, name: 'Demo Patient', email: 'demo@sweety.app', role: 'patient' },
      { id: 2, name: 'Jane Doe', email: 'jane@sweety.app', role: 'patient' },
      { id: 3, name: 'Dr. Sam Carter', email: 'doctor@sweety.app', role: 'doctor' },
      { id: 4, name: 'Dr. Other', email: 'otherdoc@sweety.app', role: 'doctor' }
    );

    mockAssignments.push({
      doctor_id: 3,
      patient_id: 1,
      assigned_at: '2026-12-01T00:00:00.000Z',
    });

    mockReadings.push(
      { id: 1, user_id: 1, reading_date: '2026-10-15', slot: 'Morning (fasting)', value: 96 },
      { id: 2, user_id: 1, reading_date: '2026-10-15', slot: 'After lunch', value: 140 },
      { id: 3, user_id: 2, reading_date: '2026-10-15', slot: 'Morning (fasting)', value: 210 }
    );
  });

  it('rejects unauthenticated requests (401) and patient role (403)', async () => {
    const app = createApp();

    const unauth = await request(app).get('/api/doctor/patients');
    expect(unauth.status).toBe(401);

    const patientToken = tokenFor(1, 'patient');
    const forbiddenList = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(forbiddenList.status).toBe(403);

    const forbiddenReports = await request(app)
      .get('/api/doctor/patients/1/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(forbiddenReports.status).toBe(403);
  });

  it('lists only patients assigned to the logged-in doctor', async () => {
    const app = createApp();

    const doc3Res = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${tokenFor(3, 'doctor')}`);
    expect(doc3Res.status).toBe(200);
    expect(doc3Res.body.patients).toHaveLength(1);
    expect(doc3Res.body.patients[0]).toMatchObject({
      id: 1,
      name: 'Demo Patient',
      email: 'demo@sweety.app',
    });

    // Doctor 4 has no assigned patients
    const doc4Res = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${tokenFor(4, 'doctor')}`);
    expect(doc4Res.status).toBe(200);
    expect(doc4Res.body.patients).toEqual([]);
  });

  it('allows doctor to view assigned patient reports and blocks unassigned patients', async () => {
    const app = createApp();
    const docToken = tokenFor(3, 'doctor');

    const assignedRes = await request(app)
      .get('/api/doctor/patients/1/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${docToken}`);
    expect(assignedRes.status).toBe(200);
    expect(assignedRes.body.patient).toEqual({
      id: 1,
      name: 'Demo Patient',
      email: 'demo@sweety.app',
    });
    expect(assignedRes.body.reports.daily).toMatchObject({
      count: 2,
      highest: 140,
      lowest: 96,
      average: 118,
      isEmpty: false,
    });

    const unassignedRes = await request(app)
      .get('/api/doctor/patients/2/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${docToken}`);
    expect(unassignedRes.status).toBe(403);
    expect(unassignedRes.body.error).toBe('This patient is not assigned to you.');
  });
});
