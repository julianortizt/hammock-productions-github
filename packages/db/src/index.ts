import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = ReturnType<typeof drizzle<typeof schema>> & { $client: ReturnType<typeof postgres> };

export function createDatabase(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error('DATABASE_URL no está configurada');
  }
  const client = postgres(url, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  const db = drizzle(client, { schema });
  return Object.assign(db, { $client: client });
}

export { schema };
export * from './schema';
