import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUsers = [];
let nextUserId = 1;

vi.mock('../src/db/pool.js', () => ({
  pool: {
    query: vi.fn(async (sql, params = []) => {
      if (sql.includes('SELECT id FROM users WHERE email = $1')) {
        const found = mockUsers.filter((u) => u.email === params[0]);
        return { rows: found.map((u) => ({ id: u.id })) };
      }

      if (sql.includes('INSERT INTO users')) {
        const [name, email, passwordHash, role = 'patient'] = params;
        const user = {
          id: nextUserId++,
          name,
          email,
          role,
          password_hash: passwordHash,
          created_at: new Date().toISOString(),
        };
        mockUsers.push(user);
        return {
          rows: [
            {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              created_at: user.created_at,
            },
          ],
        };
      }

      if (sql.includes('password_hash') && sql.includes('FROM users')) {
        const found = mockUsers.filter((u) => u.email === params[0]);
        return { rows: found };
      }

      if (sql.includes('FROM users') && sql.includes('WHERE id = $1')) {
        const found = mockUsers.filter((u) => u.id === params[0]);
        return {
          rows: found.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            created_at: u.created_at,
          })),
        };
      }

      return { rows: [] };
    }),
  },
}));

const { createApp } = await import('../src/app.js');

describe('Auth API (/api/auth)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    mockUsers.length = 0;
    nextUserId = 1;
  });

  it('registers a new user, hashes password with bcrypt, and returns JWT', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Patient',
      email: 'Alex@Example.com',
      password: 'secret123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      id: 1,
      name: 'Alex Patient',
      email: 'alex@example.com',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password_hash).toBeUndefined();

    // Stored hash in DB must be a bcrypt hash, never plaintext
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].password_hash).not.toBe('secret123');
    expect(mockUsers[0].password_hash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate email on register with 409', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'secret123',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Two',
      email: 'ALEX@example.com',
      password: 'secret123',
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error).toBe('An account with this email already exists.');
  });

  it('validates required fields on register', async () => {
    const app = createApp();
    const res = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'bad-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    const app = createApp();
    await request(app).post('/api/auth/register').send({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'secret123',
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'wrongpassword',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error).toBe('Invalid email or password.');

    const okLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'secret123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.token).toBeTruthy();
    expect(okLogin.body.user.email).toBe('alex@example.com');
  });

  it('protects GET /api/auth/me with requireAuth middleware', async () => {
    const app = createApp();
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'secret123',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toMatchObject({
      id: 1,
      name: 'Alex',
      email: 'alex@example.com',
      role: 'patient',
    });
  });

  it('supports registering as doctor and rejects invalid roles', async () => {
    const app = createApp();

    const docRes = await request(app).post('/api/auth/register').send({
      name: 'Dr. Carter',
      email: 'carter@example.com',
      password: 'secret123',
      role: 'doctor',
    });
    expect(docRes.status).toBe(201);
    expect(docRes.body.user.role).toBe('doctor');

    const badRoleRes = await request(app).post('/api/auth/register').send({
      name: 'Invalid',
      email: 'badrole@example.com',
      password: 'secret123',
      role: 'admin',
    });
    expect(badRoleRes.status).toBe(400);
  });
});
