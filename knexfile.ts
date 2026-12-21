import { loadEnv } from './src/config/load-env';
import type { Knex } from 'knex';

loadEnv();

const ssl =
  process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false;

const shared: Knex.Config = {
  client: 'pg',
  connection: {
    connectionString: process.env.DATABASE_URL,
    ssl,
  },
  pool: {
    min: 2,
    max: 10,
  },
  migrations: {
    extension: 'ts',
    directory: './migrations',
    loadExtensions: ['.ts'],
  },
};

const config: { [key: string]: Knex.Config } = {
  development: shared,
  test: shared,
  production: shared,
};

export default config;
