import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockReadings = [];

const SLOT_ORDER = {
  'Morning (fasting)': 1,
  'After breakfast': 2,
  'After lunch': 3,
  'After dinner': 4,
};

vi.mock('../src/db/pool.js', () => ({
  pool: {
    query: vi.fn(async (_sql, params = []) => {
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
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const { getReportRanges } = await import('../src/services/reportService.js');

function tokenFor(userId) {
  return jwt.sign({ sub: String(userId), email: `user${userId}@example.com` }, process.env.JWT_SECRET);
}

describe('Reports API (/api/reports)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    mockReadings.length = 0;
  });

  it('requires authentication', async () => {
    const app = createApp();
    const res = await request(app).get('/api/reports?date=2026-10-15');
    expect(res.status).toBe(401);
  });

  it('computes daily, month-to-date, and previous-month reports with 1-decimal average', async () => {
    const app = createApp();
    const token = tokenFor(1);

    mockReadings.push(
      // Previous month (Sep 2026)
      { id: 1, user_id: 1, reading_date: '2026-09-01', slot: 'Morning (fasting)', value: 90 },
      { id: 2, user_id: 1, reading_date: '2026-09-30', slot: 'After dinner', value: 131 },
      // Month-to-date before selected date (Oct 1 - Oct 14)
      { id: 3, user_id: 1, reading_date: '2026-10-01', slot: 'Morning (fasting)', value: 95 },
      // Selected date (Oct 15) - inserted out of slot order to verify sorting
      { id: 4, user_id: 1, reading_date: '2026-10-15', slot: 'After lunch', value: 155 },
      { id: 5, user_id: 1, reading_date: '2026-10-15', slot: 'Morning (fasting)', value: 100 },
      { id: 6, user_id: 1, reading_date: '2026-10-15', slot: 'After breakfast', value: 133 },
      // After Oct 15 (must NOT be included in Oct 15 month-to-date)
      { id: 7, user_id: 1, reading_date: '2026-10-20', slot: 'Morning (fasting)', value: 250 },
      // Another user's reading (must NOT be included)
      { id: 8, user_id: 2, reading_date: '2026-10-15', slot: 'Morning (fasting)', value: 500 }
    );

    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.selectedDate).toBe('2026-10-15');

    // Daily: 100, 133, 155 -> sum 388 / 3 = 129.333... -> 129.3
    expect(res.body.reports.daily).toEqual({
      startDate: '2026-10-15',
      endDate: '2026-10-15',
      count: 3,
      highest: 155,
      lowest: 100,
      average: 129.3,
      isEmpty: false,
      readings: [
        { id: 5, date: '2026-10-15', slot: 'Morning (fasting)', value: 100 },
        { id: 6, date: '2026-10-15', slot: 'After breakfast', value: 133 },
        { id: 4, date: '2026-10-15', slot: 'After lunch', value: 155 },
      ],
    });

    // Month-to-date (Oct 1 - Oct 15): 95, 100, 133, 155 -> sum 483 / 4 = 120.75 -> 120.8
    expect(res.body.reports.monthToDate).toEqual({
      startDate: '2026-10-01',
      endDate: '2026-10-15',
      count: 4,
      highest: 155,
      lowest: 95,
      average: 120.8,
      isEmpty: false,
    });

    // Monthly (Sep 1 - Sep 30): 90, 131 -> avg 110.5
    expect(res.body.reports.monthly).toEqual({
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      count: 2,
      highest: 131,
      lowest: 90,
      average: 110.5,
      isEmpty: false,
    });
  });

  it('returns empty state when no readings exist in the ranges', async () => {
    const app = createApp();
    const token = tokenFor(1);

    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.reports.daily).toEqual({
      startDate: '2026-10-15',
      endDate: '2026-10-15',
      count: 0,
      highest: null,
      lowest: null,
      average: null,
      isEmpty: true,
      readings: [],
    });
    expect(res.body.reports.monthToDate.isEmpty).toBe(true);
    expect(res.body.reports.monthly.isEmpty).toBe(true);
  });

  it('handles January -> December year rollover and leap year February ranges', () => {
    expect(getReportRanges('2026-01-15')).toEqual({
      daily: { startDate: '2026-01-15', endDate: '2026-01-15' },
      monthToDate: { startDate: '2026-01-01', endDate: '2026-01-15' },
      monthly: { startDate: '2025-12-01', endDate: '2025-12-31' },
    });

    expect(getReportRanges('2024-03-10').monthly).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
  });

  it('supports individual report endpoints and rejects invalid dates', async () => {
    const app = createApp();
    const token = tokenFor(1);

    const badDate = await request(app)
      .get('/api/reports?date=2026-02-30')
      .set('Authorization', `Bearer ${token}`);
    expect(badDate.status).toBe(400);

    const dailyRes = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.report.startDate).toBe('2026-10-15');

    const mtdRes = await request(app)
      .get('/api/reports/month-to-date?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(mtdRes.status).toBe(200);
    expect(mtdRes.body.report.startDate).toBe('2026-10-01');

    const monthlyRes = await request(app)
      .get('/api/reports/monthly?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.report.startDate).toBe('2026-09-01');
    expect(monthlyRes.body.report.endDate).toBe('2026-09-30');
  });
});
