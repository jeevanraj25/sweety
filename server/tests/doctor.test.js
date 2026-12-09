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
        const assignment = mockAssignments.find(
          (a) => a.doctor_id === doctorId && a.patient_id === patientId
        );
        if (!assignment) return { rows: [] };
        const patient = mockUsers.find((u) => u.id === patientId && u.role === 'patient');
        return {
          rows: patient
            ? [
                {
                  id: patient.id,
                  name: patient.name,
                  email: patient.email,
                  assigned_at: assignment.assigned_at,
                },
              ]
            : [],
        };
      }

      if (sql.includes('FROM doctor_patients dp') && sql.includes('WHERE dp.doctor_id = $1')) {
        const [doctorId] = params;
        const rows = mockAssignments
          .filter((a) => a.doctor_id === doctorId)
          .map((a) => {
            const u = mockUsers.find((usr) => usr.id === a.patient_id && usr.role === 'patient');
            if (!u) return null;
            const userReadings = mockReadings.filter((r) => r.user_id === u.id);
            const latestReadingDate =
              userReadings.length > 0
                ? [...userReadings].sort((x, y) => y.reading_date.localeCompare(x.reading_date))[0]
                    .reading_date
                : null;
            return {
              id: u.id,
              name: u.name,
              email: u.email,
              assigned_at: a.assigned_at,
              total_readings: userReadings.length,
              latest_reading_date: latestReadingDate,
            };
          })
          .filter(Boolean)
          .sort((a, b) => a.name.localeCompare(b.name));
        return { rows };
      }

      if (sql.includes('FROM readings') && sql.includes('COUNT(*)::int AS total')) {
        const userId = params[0];
        let rows = mockReadings.filter((r) => r.user_id === userId);
        if (params.length >= 3) {
          rows = rows.filter((r) => r.reading_date >= params[1] && r.reading_date <= params[2]);
        }
        return { rows: [{ total: rows.length }] };
      }

      if (sql.includes('FROM readings') && sql.includes('user_id = $1')) {
        const userId = params[0];
        let rows = mockReadings.filter((r) => r.user_id === userId);
        if (sql.includes('reading_date >= $2 AND reading_date <= $3')) {
          rows = rows.filter((r) => r.reading_date >= params[1] && r.reading_date <= params[2]);
        }
        rows = [...rows].sort((a, b) => {
          const cmp = sql.includes('ORDER BY reading_date DESC')
            ? b.reading_date.localeCompare(a.reading_date)
            : a.reading_date.localeCompare(b.reading_date);
          if (cmp !== 0) return cmp;
          return (SLOT_ORDER[a.slot] || 99) - (SLOT_ORDER[b.slot] || 99);
        });
        if (sql.includes('LIMIT')) {
          const limit = params[params.length - 2];
          const offset = params[params.length - 1];
          rows = rows.slice(offset, offset + limit);
        }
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

  it('lists only patients assigned to the logged-in doctor with reading summary', async () => {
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
      totalReadings: 2,
      latestReadingDate: '2026-10-15',
    });

    const doc4Res = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${tokenFor(4, 'doctor')}`);
    expect(doc4Res.status).toBe(200);
    expect(doc4Res.body.patients).toEqual([]);
  });

  it('allows doctor to view assigned patient reports and readings while blocking unassigned patients', async () => {
    const app = createApp();
    const docToken = tokenFor(3, 'doctor');

    const assignedRes = await request(app)
      .get('/api/doctor/patients/1/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${docToken}`);
    expect(assignedRes.status).toBe(200);
    expect(assignedRes.body.patient).toMatchObject({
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

    const readingsRes = await request(app)
      .get('/api/doctor/patients/1/readings?from=2026-10-01&to=2026-10-15&limit=20')
      .set('Authorization', `Bearer ${docToken}`);
    expect(readingsRes.status).toBe(200);
    expect(readingsRes.body.readings).toHaveLength(2);

    const unassignedRes = await request(app)
      .get('/api/doctor/patients/2/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${docToken}`);
    expect(unassignedRes.status).toBe(403);
    expect(unassignedRes.body.error).toBe('This patient is not assigned to you.');
  });
});
