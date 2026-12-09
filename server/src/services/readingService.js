import { pool } from '../db/pool.js';

export const READING_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const WHOLE_NUMBER_REGEX = /^-?\d+$/;

export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function duplicateSlotMessage(slot) {
  const article = slot.startsWith('After') ? 'an' : 'a';
  return `You already have ${article} ${slot} reading for this date.`;
}

function validateReadingInput({ date, slot, value }) {
  const normalizedDate = typeof date === 'string' ? date.trim() : '';
  if (!normalizedDate) {
    throw Object.assign(new Error('Please select a date.'), { status: 400 });
  }
  if (!isValidCalendarDate(normalizedDate)) {
    throw Object.assign(new Error('Please enter a valid date (YYYY-MM-DD).'), { status: 400 });
  }
  if (normalizedDate > getTodayDateString()) {
    throw Object.assign(new Error('Date cannot be in the future.'), { status: 400 });
  }

  const normalizedSlot = typeof slot === 'string' ? slot.trim() : '';
  if (!READING_SLOTS.includes(normalizedSlot)) {
    throw Object.assign(new Error('Please select a valid time slot.'), { status: 400 });
  }

  if (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    throw Object.assign(new Error('Please enter a glucose value.'), { status: 400 });
  }

  if (typeof value === 'boolean') {
    throw Object.assign(new Error('Value must be between 40 and 600 mg/dl.'), { status: 400 });
  }

  const rawValue = typeof value === 'number' ? String(value) : String(value).trim();
  if (!WHOLE_NUMBER_REGEX.test(rawValue)) {
    throw Object.assign(new Error('Value must be between 40 and 600 mg/dl.'), { status: 400 });
  }

  const parsedValue = Number(rawValue);
  if (!Number.isInteger(parsedValue) || parsedValue < 40 || parsedValue > 600) {
    throw Object.assign(new Error('Value must be between 40 and 600 mg/dl.'), { status: 400 });
  }

  return {
    date: normalizedDate,
    slot: normalizedSlot,
    value: parsedValue,
  };
}

function formatReading(row) {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.reading_date,
    slot: row.slot,
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureDayConstraints(userId, date, slot, excludeReadingId = null) {
  const existingForDate = await pool.query(
    `SELECT id, slot
     FROM readings
     WHERE user_id = $1 AND reading_date = $2`,
    [userId, date]
  );

  const otherReadings = excludeReadingId
    ? existingForDate.rows.filter((r) => r.id !== excludeReadingId)
    : existingForDate.rows;

  if (otherReadings.length >= 4) {
    throw Object.assign(new Error('You can add only 4 readings per day.'), { status: 400 });
  }

  const duplicate = otherReadings.find((r) => r.slot === slot);
  if (duplicate) {
    throw Object.assign(new Error(duplicateSlotMessage(slot)), { status: 400 });
  }
}

function parsePaginationParam(raw, fallback, { min = 1, max = 100, label }) {
  if (raw === undefined || raw === '') return fallback;
  const trimmed = String(raw).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw Object.assign(
      new Error(`${label} must be a whole number between ${min} and ${max}.`),
      { status: 400 }
    );
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw Object.assign(
      new Error(`${label} must be a whole number between ${min} and ${max}.`),
      { status: 400 }
    );
  }
  return parsed;
}

export async function listReadings(userId, filters = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (filters.date) {
    if (!isValidCalendarDate(filters.date)) {
      throw Object.assign(new Error('Please enter a valid date (YYYY-MM-DD).'), { status: 400 });
    }
    params.push(filters.date);
    conditions.push(`reading_date = $${params.length}`);
  } else {
    if (filters.from) {
      if (!isValidCalendarDate(filters.from)) {
        throw Object.assign(new Error('Please enter a valid from date (YYYY-MM-DD).'), { status: 400 });
      }
      params.push(filters.from);
      conditions.push(`reading_date >= $${params.length}`);
    }
    if (filters.to) {
      if (!isValidCalendarDate(filters.to)) {
        throw Object.assign(new Error('Please enter a valid to date (YYYY-MM-DD).'), { status: 400 });
      }
      params.push(filters.to);
      conditions.push(`reading_date <= $${params.length}`);
    }
  }

  const page = parsePaginationParam(filters.page, 1, {
    min: 1,
    max: 100000,
    label: 'Page',
  });
  const limit = parsePaginationParam(filters.limit, 20, {
    min: 1,
    max: 100,
    label: 'Limit',
  });
  const offset = (page - 1) * limit;

  const whereClause = conditions.join(' AND ');

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM readings
     WHERE ${whereClause}`,
    params
  );
  const total = countResult.rows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const dataParams = [...params, limit, offset];
  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;

  const result = await pool.query(
    `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
     FROM readings
     WHERE ${whereClause}
     ORDER BY reading_date DESC,
       CASE slot
         WHEN 'Morning (fasting)' THEN 1
         WHEN 'After breakfast' THEN 2
         WHEN 'After lunch' THEN 3
         WHEN 'After dinner' THEN 4
         ELSE 5
       END ASC
     LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
    dataParams
  );

  return {
    readings: result.rows.map(formatReading),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export async function getReadingById(userId, readingId) {
  const id = Number(readingId);
  if (!Number.isInteger(id) || id <= 0) {
    throw Object.assign(new Error('Invalid reading ID.'), { status: 400 });
  }

  const result = await pool.query(
    `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
     FROM readings
     WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );

  if (result.rows.length === 0) {
    throw Object.assign(new Error('Reading not found.'), { status: 404 });
  }

  return formatReading(result.rows[0]);
}

export async function createReading(userId, payload) {
  const { date, slot, value } = validateReadingInput(payload);

  await ensureDayConstraints(userId, date, slot);

  try {
    const result = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [userId, date, slot, value]
    );

    return formatReading(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      throw Object.assign(new Error(duplicateSlotMessage(slot)), { status: 400 });
    }
    throw error;
  }
}

export async function updateReading(userId, readingId, payload) {
  const id = Number(readingId);
  if (!Number.isInteger(id) || id <= 0) {
    throw Object.assign(new Error('Invalid reading ID.'), { status: 400 });
  }

  const existing = await pool.query(
    `SELECT id FROM readings WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw Object.assign(new Error('Reading not found.'), { status: 404 });
  }

  const { date, slot, value } = validateReadingInput(payload);

  await ensureDayConstraints(userId, date, slot, id);

  try {
    const result = await pool.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [date, slot, value, id, userId]
    );

    return formatReading(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      throw Object.assign(new Error(duplicateSlotMessage(slot)), { status: 400 });
    }
    throw error;
  }
}

export async function deleteReading(userId, readingId) {
  const id = Number(readingId);
  if (!Number.isInteger(id) || id <= 0) {
    throw Object.assign(new Error('Invalid reading ID.'), { status: 400 });
  }

  const result = await pool.query(
    `DELETE FROM readings
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [id, userId]
  );

  if (result.rows.length === 0) {
    throw Object.assign(new Error('Reading not found.'), { status: 404 });
  }

  return { id: result.rows[0].id };
}
