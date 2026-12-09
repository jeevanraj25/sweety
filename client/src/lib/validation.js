const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const WHOLE_NUMBER_REGEX = /^-?\d+$/;

export const READING_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr) {
  if (!DATE_REGEX.test(dateStr || '')) return dateStr || '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateRange(startDate, endDate) {
  if (!startDate || !endDate) return '';
  if (startDate === endDate) return formatDisplayDate(startDate);

  const [sYear] = startDate.split('-');
  const [eYear] = endDate.split('-');
  if (sYear === eYear) {
    const [y, m, d] = startDate.split('-').map(Number);
    const startShort = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));
    return `${startShort} – ${formatDisplayDate(endDate)}`;
  }

  return `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`;
}

export function validateName(name) {
  if (!name || !name.trim()) {
    return 'Name is required.';
  }
  return '';
}

export function validateEmail(email) {
  const trimmed = typeof email === 'string' ? email.trim() : '';
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validatePassword(password, { minLength = 1 } = {}) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < minLength) {
    return `Password must be at least ${minLength} characters.`;
  }
  return '';
}

export function validateReadingDate(dateStr) {
  const trimmed = typeof dateStr === 'string' ? dateStr.trim() : '';
  if (!trimmed) {
    return 'Please select a date.';
  }
  if (!DATE_REGEX.test(trimmed)) {
    return 'Please enter a valid date (YYYY-MM-DD).';
  }
  if (trimmed > getTodayDateString()) {
    return 'Date cannot be in the future.';
  }
  return '';
}

export function validateReadingSlot(slot) {
  if (!READING_SLOTS.includes(slot)) {
    return 'Please select a valid time slot.';
  }
  return '';
}

export function validateReadingValue(value) {
  const raw = value === undefined || value === null ? '' : String(value).trim();
  if (!raw) {
    return 'Please enter a glucose value.';
  }
  if (!WHOLE_NUMBER_REGEX.test(raw)) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  return '';
}
