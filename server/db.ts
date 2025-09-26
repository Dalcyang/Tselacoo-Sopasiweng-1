import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../shared/schema';

declare global {
  var db: ReturnType<typeof drizzle<typeof schema>> | undefined;
  var pool: Pool | undefined;
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

export const pool =
  global.pool ||
  new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

if (process.env.NODE_ENV !== 'production') {
  global.pool = pool;
}

export const db = global.db || drizzle(pool, { schema });

if (process.env.NODE_ENV !== 'production') {
  global.db = db;
}

export * from '../shared/schema';
