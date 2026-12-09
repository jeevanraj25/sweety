import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['patient', 'doctor'];

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return secret;
}

function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role || 'patient',
    createdAt: row.created_at,
  };
}

export async function registerUser({ name, email, password, role }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';
  const normalizedRole =
    role === undefined || role === ''
      ? 'patient'
      : String(role).trim().toLowerCase();

  if (!trimmedName) {
    throw Object.assign(new Error('Name is required.'), { status: 400 });
  }
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw Object.assign(new Error('Please enter a valid email address.'), { status: 400 });
  }
  if (rawPassword.length < 6) {
    throw Object.assign(new Error('Password must be at least 6 characters.'), { status: 400 });
  }
  if (!VALID_ROLES.includes(normalizedRole)) {
    throw Object.assign(new Error("Role must be either 'patient' or 'doctor'."), { status: 400 });
  }

  const existing = await pool.query(
    'SELECT id FROM users WHERE email = $1',
    [normalizedEmail]
  );
  if (existing.rows.length > 0) {
    throw Object.assign(new Error('An account with this email already exists.'), { status: 409 });
  }

  const passwordHash = await bcrypt.hash(rawPassword, SALT_ROUNDS);

  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at`,
    [trimmedName, normalizedEmail, passwordHash, normalizedRole]
  );

  const user = formatUser(result.rows[0]);
  const token = signToken(user);

  return { user, token };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const rawPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail || !rawPassword) {
    throw Object.assign(new Error('Email and password are required.'), { status: 400 });
  }

  const result = await pool.query(
    `SELECT id, name, email, role, password_hash, created_at
     FROM users
     WHERE email = $1`,
    [normalizedEmail]
  );

  const row = result.rows[0];
  if (!row) {
    throw Object.assign(new Error('Invalid email or password.'), { status: 401 });
  }

  const isMatch = await bcrypt.compare(rawPassword, row.password_hash);
  if (!isMatch) {
    throw Object.assign(new Error('Invalid email or password.'), { status: 401 });
  }

  const user = formatUser(row);
  const token = signToken(user);

  return { user, token };
}

export async function getUserById(userId) {
  const result = await pool.query(
    `SELECT id, name, email, role, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  const row = result.rows[0];
  if (!row) {
    throw Object.assign(new Error('User not found.'), { status: 404 });
  }

  return formatUser(row);
}
