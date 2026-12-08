import 'dotenv/config';
import bcrypt from 'bcrypt';
import { pool } from './pool.js';

const DEMO_USERS = [
  {
    name: 'Demo Patient',
    email: 'demo@sweety.app',
    password: 'password123',
  },
  {
    name: 'Jane Doe',
    email: 'jane@sweety.app',
    password: 'password123',
  },
];

async function seedAuth() {
  for (const user of DEMO_USERS) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      [user.name, user.email, passwordHash]
    );
  }

  console.log('Seeded demo users (auth only):');
  for (const user of DEMO_USERS) {
    console.log(`- ${user.email} / ${user.password}`);
  }
}

seedAuth()
  .catch((err) => {
    console.error('Failed to seed users:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
