import 'dotenv/config';
import bcrypt from 'bcrypt';
import { pool } from './pool.js';

const DEMO_USERS = [
  {
    name: 'Demo Patient',
    email: 'demo@sweety.app',
    password: 'password123',
    role: 'patient',
  },
  {
    name: 'Maya Patel',
    email: 'maya@sweety.app',
    password: 'password123',
    role: 'patient',
  },
  {
    name: 'Liam Brooks',
    email: 'liam@sweety.app',
    password: 'password123',
    role: 'patient',
  },
  {
    name: 'Jane Doe',
    email: 'jane@sweety.app',
    password: 'password123',
    role: 'patient',
  },
  {
    name: 'Dr. Sam Carter',
    email: 'doctor@sweety.app',
    password: 'password123',
    role: 'doctor',
  },
];

const SLOTS = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];

function formatDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function buildReadingsFromConfig({ todayValues, currentMonthOffsets, prevMonthDays }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();

  const readings = [];
  const todayStr = formatDate(year, month, todayDay);

  todayValues.forEach((value, idx) => {
    readings.push({ date: todayStr, slot: SLOTS[idx], value });
  });

  for (const sample of currentMonthOffsets) {
    const day = todayDay - sample.dayOffset;
    if (day >= 1) {
      const dateStr = formatDate(year, month, day);
      sample.entries.forEach((value, idx) => {
        readings.push({ date: dateStr, slot: SLOTS[idx], value });
      });
    }
  }

  const prevMonthDate = new Date(year, month - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();

  for (const sample of prevMonthDays) {
    const dateStr = formatDate(prevYear, prevMonth, sample.day);
    sample.entries.forEach((value, idx) => {
      readings.push({ date: dateStr, slot: SLOTS[idx], value });
    });
  }

  return readings;
}

async function insertReadingsForUser(userId, readings) {
  for (const reading of readings) {
    await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
      [userId, reading.date, reading.slot, reading.value]
    );
  }
}

async function seed() {
  const userIdsByEmail = {};

  for (const user of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    const res = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role
       RETURNING id, email`,
      [user.name, user.email, passwordHash, user.role]
    );
    userIdsByEmail[user.email] = res.rows[0].id;
  }

  // 1. Demo Patient (today has 2 open slots; full current + previous month data)
  const demoReadings = buildReadingsFromConfig({
    todayValues: [96, 132],
    currentMonthOffsets: [
      { dayOffset: 1, entries: [92, 128, 141, 118] },
      { dayOffset: 2, entries: [99, 138, 152, 126] },
      { dayOffset: 4, entries: [94, 124, 136, 115] },
    ],
    prevMonthDays: [
      { day: 3, entries: [90, 125, 139, 120] },
      { day: 10, entries: [102, 144, 160, 131] },
      { day: 18, entries: [88, 119, 134, 114] },
      { day: 25, entries: [97, 135, 149, 128] },
    ],
  });
  await insertReadingsForUser(userIdsByEmail['demo@sweety.app'], demoReadings);

  // 2. Maya Patel (higher post-meal readings across current + previous month)
  const mayaReadings = buildReadingsFromConfig({
    todayValues: [118, 168, 184],
    currentMonthOffsets: [
      { dayOffset: 1, entries: [112, 162, 179, 155] },
      { dayOffset: 3, entries: [121, 174, 192, 160] },
    ],
    prevMonthDays: [
      { day: 5, entries: [115, 166, 185, 152] },
      { day: 14, entries: [124, 178, 198, 164] },
      { day: 22, entries: [110, 158, 172, 149] },
    ],
  });
  await insertReadingsForUser(userIdsByEmail['maya@sweety.app'], mayaReadings);

  // 3. Liam Brooks (well-controlled current month readings; empty previous month for empty-state variety)
  const liamReadings = buildReadingsFromConfig({
    todayValues: [86, 114, 122, 108],
    currentMonthOffsets: [
      { dayOffset: 2, entries: [89, 116, 126, 111] },
    ],
    prevMonthDays: [],
  });
  await insertReadingsForUser(userIdsByEmail['liam@sweety.app'], liamReadings);

  // 4. Jane Doe (unassigned to Dr. Sam Carter for isolation testing)
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(
    yesterday.getFullYear(),
    yesterday.getMonth(),
    yesterday.getDate()
  );
  await insertReadingsForUser(userIdsByEmail['jane@sweety.app'], [
    { date: yesterdayStr, slot: 'Morning (fasting)', value: 111 },
  ]);

  // Assign Demo Patient, Maya Patel, and Liam Brooks to Dr. Sam Carter
  const doctorUserId = userIdsByEmail['doctor@sweety.app'];
  for (const patientEmail of ['demo@sweety.app', 'maya@sweety.app', 'liam@sweety.app']) {
    await pool.query(
      `INSERT INTO doctor_patients (doctor_id, patient_id)
       VALUES ($1, $2)
       ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
      [doctorUserId, userIdsByEmail[patientEmail]]
    );
  }

  console.log('Seeded demo users:');
  for (const user of DEMO_USERS) {
    console.log(`- [${user.role}] ${user.email} / ${user.password}`);
  }
  console.log(
    'Assigned demo@sweety.app, maya@sweety.app, and liam@sweety.app to doctor@sweety.app (jane@sweety.app remains unassigned).'
  );
}

seed()
  .catch((err) => {
    console.error('Failed to seed database:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
