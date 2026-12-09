import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockReadings = [];
let nextReadingId = 1;

const SLOT_ORDER = {
  'Morning (fasting)': 1,
  'After breakfast': 2,
  'After lunch': 3,
  'After dinner': 4,
};

vi.mock('../src/db/pool.js', () => ({
  pool: {
    query: vi.fn(async (sql, params = []) => {
      if (sql.includes('SELECT id, slot') && sql.includes('FROM readings')) {
        const [userId, date] = params;
        return {
          rows: mockReadings
            .filter((r) => r.user_id === userId && r.reading_date === date)
            .map((r) => ({ id: r.id, slot: r.slot })),
        };
      }

      if (sql.includes('INSERT INTO readings')) {
        const [userId, readingDate, slot, value] = params;
        const now = new Date().toISOString();
        const row = {
          id: nextReadingId++,
          user_id: userId,
          reading_date: readingDate,
          slot,
          value,
          created_at: now,
          updated_at: now,
        };
        mockReadings.push(row);
        return { rows: [row] };
      }

      if (sql.includes('SELECT id FROM readings WHERE id = $1 AND user_id = $2')) {
        const [id, userId] = params;
        const found = mockReadings.filter((r) => r.id === id && r.user_id === userId);
        return { rows: found.map((r) => ({ id: r.id })) };
      }

      if (sql.includes('UPDATE readings')) {
        const [readingDate, slot, value, id, userId] = params;
        const row = mockReadings.find((r) => r.id === id && r.user_id === userId);
        if (!row) return { rows: [] };
        row.reading_date = readingDate;
        row.slot = slot;
        row.value = value;
        row.updated_at = new Date().toISOString();
        return { rows: [row] };
      }

      if (sql.includes('DELETE FROM readings')) {
        const [id, userId] = params;
        const idx = mockReadings.findIndex((r) => r.id === id && r.user_id === userId);
        if (idx === -1) return { rows: [] };
        const [removed] = mockReadings.splice(idx, 1);
        return { rows: [{ id: removed.id }] };
      }

      if (sql.includes('FROM readings') && sql.includes('WHERE id = $1 AND user_id = $2')) {
        const [id, userId] = params;
        return {
          rows: mockReadings.filter((r) => r.id === id && r.user_id === userId),
        };
      }

      if (sql.includes('FROM readings') && sql.includes('user_id = $1')) {
        const userId = params[0];
        let rows = mockReadings.filter((r) => r.user_id === userId);
        if (sql.includes('reading_date = $2')) {
          rows = rows.filter((r) => r.reading_date === params[1]);
        }

        if (sql.includes('COUNT(*)::int AS total')) {
          return { rows: [{ total: rows.length }] };
        }

        rows = [...rows].sort((a, b) => {
          if (a.reading_date !== b.reading_date) {
            return b.reading_date.localeCompare(a.reading_date);
          }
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
const { getTodayDateString } = await import('../src/services/readingService.js');

function tokenFor(userId, email = `user${userId}@example.com`) {
  return jwt.sign({ sub: String(userId), email }, process.env.JWT_SECRET);
}

function getFutureDateString() {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('Readings API (/api/readings)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    mockReadings.length = 0;
    nextReadingId = 1;
  });

  it('requires authentication on readings endpoints', async () => {
    const app = createApp();
    const res = await request(app).get('/api/readings');
    expect(res.status).toBe(401);
  });

  it('creates, lists, edits, and deletes readings only for the logged-in user', async () => {
    const app = createApp();
    const token1 = tokenFor(1);
    const token2 = tokenFor(2);
    const today = getTodayDateString();

    const createRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token1}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 98 });

    expect(createRes.status).toBe(201);
    expect(createRes.body.reading).toMatchObject({
      id: 1,
      userId: 1,
      date: today,
      slot: 'Morning (fasting)',
      value: 98,
    });

    // User 2 cannot see User 1's reading
    const listUser2 = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${token2}`);
    expect(listUser2.status).toBe(200);
    expect(listUser2.body.readings).toEqual([]);

    // User 2 cannot edit or delete User 1's reading
    const editUser2 = await request(app)
      .put('/api/readings/1')
      .set('Authorization', `Bearer ${token2}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 110 });
    expect(editUser2.status).toBe(404);

    const deleteUser2 = await request(app)
      .delete('/api/readings/1')
      .set('Authorization', `Bearer ${token2}`);
    expect(deleteUser2.status).toBe(404);

    // User 1 updates same slot & date without duplicate error
    const editUser1 = await request(app)
      .put('/api/readings/1')
      .set('Authorization', `Bearer ${token1}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 105 });
    expect(editUser1.status).toBe(200);
    expect(editUser1.body.reading.value).toBe(105);

    // User 1 deletes reading
    const deleteUser1 = await request(app)
      .delete('/api/readings/1')
      .set('Authorization', `Bearer ${token1}`);
    expect(deleteUser1.status).toBe(200);

    const listAfterDelete = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${token1}`);
    expect(listAfterDelete.body.readings).toEqual([]);
  });

  it('validates required value and whole number range 40..600', async () => {
    const app = createApp();
    const token = tokenFor(1);
    const today = getTodayDateString();

    const missingVal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: '' });
    expect(missingVal.status).toBe(400);
    expect(missingVal.body.error).toBe('Please enter a glucose value.');

    for (const badVal of [39, 601, 120.5, 'abc']) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, slot: 'Morning (fasting)', value: badVal });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
    }

    const minBoundary = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 40 });
    expect(minBoundary.status).toBe(201);

    const maxBoundary = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After dinner', value: '600' });
    expect(maxBoundary.status).toBe(201);
  });

  it('rejects duplicate slot per day and max 4 readings per day', async () => {
    const app = createApp();
    const token = tokenFor(1);
    const today = getTodayDateString();

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After lunch', value: 140 });

    const dupRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After lunch', value: 145 });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.error).toBe('You already have an After lunch reading for this date.');

    // Fill remaining 3 slots
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 95 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After breakfast', value: 130 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After dinner', value: 150 });

    // 5th reading on the same day hits the 4/day cap
    const fifthRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 100 });
    expect(fifthRes.status).toBe(400);
    expect(fifthRes.body.error).toBe('You can add only 4 readings per day.');
  });

  it('rejects future dates', async () => {
    const app = createApp();
    const token = tokenFor(1);

    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        date: getFutureDateString(),
        slot: 'Morning (fasting)',
        value: 100,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Date cannot be in the future.');
  });

  it('paginates GET /api/readings with ?page and ?limit', async () => {
    const app = createApp();
    const token = tokenFor(1);
    const today = getTodayDateString();

    for (const [slot, value] of [
      ['Morning (fasting)', 95],
      ['After breakfast', 125],
      ['After lunch', 145],
      ['After dinner', 130],
    ]) {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, slot, value });
    }

    const page1 = await request(app)
      .get('/api/readings?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.readings).toHaveLength(2);
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });

    const page2 = await request(app)
      .get('/api/readings?page=2&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(page2.status).toBe(200);
    expect(page2.body.readings).toHaveLength(2);
    expect(page2.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasNextPage: false,
      hasPrevPage: true,
    });

    const badPage = await request(app)
      .get('/api/readings?page=0&limit=20')
      .set('Authorization', `Bearer ${token}`);
    expect(badPage.status).toBe(400);

    const badLimit = await request(app)
      .get('/api/readings?page=1&limit=200')
      .set('Authorization', `Bearer ${token}`);
    expect(badLimit.status).toBe(400);
  });
});
