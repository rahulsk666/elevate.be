process.env.NODE_ENV = 'test';

import { loadEnv } from '../src/config/load-env';

loadEnv();

const databaseUrl = process.env.DATABASE_URL ?? '';
if (databaseUrl.includes('pooler.supabase.com')) {
  throw new Error('Tests must not use the production database');
}
