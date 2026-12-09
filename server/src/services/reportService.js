import { pool } from '../db/pool.js';
import { getTodayDateString, isValidCalendarDate } from './readingService.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function getReportRanges(selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number);

  const monthToDateStart = `${year}-${pad2(month)}-01`;

  // Day 0 of the selected month (1-based `month` -> 0-based `month - 1`) is the last day of the previous month.
  const prevMonthLastDay = new Date(Date.UTC(year, month - 1, 0));
  const prevYear = prevMonthLastDay.getUTCFullYear();
  const prevMonth = prevMonthLastDay.getUTCMonth() + 1;
  const prevLastDate = prevMonthLastDay.getUTCDate();

  return {
    daily: {
      startDate: selectedDate,
      endDate: selectedDate,
    },
    monthToDate: {
      startDate: monthToDateStart,
      endDate: selectedDate,
    },
    monthly: {
      startDate: `${prevYear}-${pad2(prevMonth)}-01`,
      endDate: `${prevYear}-${pad2(prevMonth)}-${pad2(prevLastDate)}`,
    },
  };
}

function summarizeReadings(readings, { startDate, endDate }, includeReadings = false) {
  const count = readings.length;

  const summary = {
    startDate,
    endDate,
    count,
    highest: count > 0 ? Math.max(...readings.map((r) => r.value)) : null,
    lowest: count > 0 ? Math.min(...readings.map((r) => r.value)) : null,
    average:
      count > 0
        ? Number((readings.reduce((sum, r) => sum + r.value, 0) / count).toFixed(1))
        : null,
    isEmpty: count === 0,
  };

  if (includeReadings) {
    summary.readings = readings;
  }

  return summary;
}

function resolveSelectedDate(dateParam) {
  if (dateParam === undefined || dateParam === '') {
    return getTodayDateString();
  }
  const normalized = typeof dateParam === 'string' ? dateParam.trim() : '';
  if (!isValidCalendarDate(normalized)) {
    throw Object.assign(new Error('Please enter a valid date (YYYY-MM-DD).'), { status: 400 });
  }
  return normalized;
}

export async function getReportsForDate(userId, dateParam) {
  const selectedDate = resolveSelectedDate(dateParam);
  const ranges = getReportRanges(selectedDate);

  const result = await pool.query(
    `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
     FROM readings
     WHERE user_id = $1 AND reading_date >= $2 AND reading_date <= $3
     ORDER BY reading_date ASC,
       CASE slot
         WHEN 'Morning (fasting)' THEN 1
         WHEN 'After breakfast' THEN 2
         WHEN 'After lunch' THEN 3
         WHEN 'After dinner' THEN 4
         ELSE 5
       END ASC`,
    [userId, ranges.monthly.startDate, selectedDate]
  );

  const allReadings = result.rows.map((row) => ({
    id: row.id,
    date: row.reading_date,
    slot: row.slot,
    value: row.value,
  }));

  const dailyReadings = allReadings.filter((r) => r.date === selectedDate);
  const monthToDateReadings = allReadings.filter(
    (r) => r.date >= ranges.monthToDate.startDate && r.date <= ranges.monthToDate.endDate
  );
  const monthlyReadings = allReadings.filter(
    (r) => r.date >= ranges.monthly.startDate && r.date <= ranges.monthly.endDate
  );

  return {
    selectedDate,
    reports: {
      daily: summarizeReadings(dailyReadings, ranges.daily, true),
      monthToDate: summarizeReadings(monthToDateReadings, ranges.monthToDate, false),
      monthly: summarizeReadings(monthlyReadings, ranges.monthly, false),
    },
  };
}
