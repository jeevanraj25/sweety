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

function formatDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function buildSampleReadings() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();

  const readings = [];

  // Today: leave 2 slots open so you can test adding, duplicate-slot, and 4/day limit
  const todayStr = formatDate(year, month, todayDay);
  readings.push(
    { date: todayStr, slot: 'Morning (fasting)', value: 96 },
    { date: todayStr, slot: 'After breakfast', value: 132 }
  );

  // Earlier days in current month (Month-to-date test data)
  const currentMonthSamples = [
    { dayOffset: 1, entries: [92, 128, 141, 118] },
    { dayOffset: 2, entries: [99, 138, 152, 126] },
    { dayOffset: 4, entries: [94, 124, 136, 115] },
  ];
  const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];

  for (const sample of currentMonthSamples) {
    const day = todayDay - sample.dayOffset;
    if (day >= 1) {
      const dateStr = formatDate(year, month, day);
      sample.entries.forEach((value, idx) => {
        readings.push({ date: dateStr, slot: slots[idx], value });
      });
    }
  }

  // Previous calendar month (Monthly report test data)
  const prevMonthDate = new Date(year, month - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();

  const prevMonthDays = [
    { day: 3, entries: [90, 125, 139, 120] },
    { day: 10, entries: [102, 144, 160, 131] },
    { day: 18, entries: [88, 119, 134, 114] },
    { day: 25, entries: [97, 135, 149, 128] },
  ];

  for (const sample of prevMonthDays) {
    const dateStr = formatDate(prevYear, prevMonth, sample.day);
    sample.entries.forEach((value, idx) => {
      readings.push({ date: dateStr, slot: slots[idx], value });
    });
  }

  return readings;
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

  const demoUserId = userIdsByEmail['demo@sweety.app'];
  const demoReadings = buildSampleReadings();

  for (const reading of demoReadings) {
    await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
      [demoUserId, reading.date, reading.slot, reading.value]
    );
  }

  // Seed one reading for Jane Doe to verify user isolation
  const janeUserId = userIdsByEmail['jane@sweety.app'];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(
    yesterday.getFullYear(),
    yesterday.getMonth(),
    yesterday.getDate()
  );

  await pool.query(
    `INSERT INTO readings (user_id, reading_date, slot, value)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
    [janeUserId, yesterdayStr, 'Morning (fasting)', 111]
  );

  // Assign Demo Patient to Dr. Sam Carter (leave Jane Doe unassigned for isolation testing)
  const doctorUserId = userIdsByEmail['doctor@sweety.app'];
  await pool.query(
    `INSERT INTO doctor_patients (doctor_id, patient_id)
     VALUES ($1, $2)
     ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
    [doctorUserId, demoUserId]
  );

  console.log('Seeded demo users:');
  for (const user of DEMO_USERS) {
    console.log(`- [${user.role}] ${user.email} / ${user.password}`);
  }
  console.log('Assigned demo@sweety.app to doctor@sweety.app (jane@sweety.app remains unassigned).');
  console.log(`Seeded ${demoReadings.length} sample readings for demo@sweety.app (and 1 for jane@sweety.app).`);
}

seed()
  .catch((err) => {
    console.error('Failed to seed database:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
