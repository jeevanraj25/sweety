import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function initDb() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Database schema initialized successfully.');
}

initDb()
  .catch((err) => {
    console.error('Failed to initialize database schema:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
