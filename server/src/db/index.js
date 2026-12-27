import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
});

export async function initDatabase() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'init.sql'), 'utf-8');
  await pool.query(schemaSql);

  // Seed always-live 'demo' match
  await pool.query(
    `INSERT INTO matches (id, team_a, team_b, innings, runs, wickets, legal_balls, status)
     VALUES ('demo', 'IND', 'AUS', 1, 0, 0, 0, 'live')
     ON CONFLICT (id) DO NOTHING`
  );

  // Seed default admin account for admin-only /simulate tests
  const adminHash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ('admin@krikbuzz.live', $1, 'Match Admin', 'admin')
     ON CONFLICT (email) DO NOTHING`,
    [adminHash]
  );

  console.log('Connected to Neon PostgreSQL & tables initialized');
}
