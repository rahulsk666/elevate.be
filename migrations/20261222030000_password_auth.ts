import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS username TEXT,
      ADD COLUMN IF NOT EXISTS password_hash TEXT,
      ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ
  `);
  await knex.raw(`
    UPDATE users
    SET email_verified_at = COALESCE(email_verified_at, NOW())
    WHERE email_verified_at IS NULL
  `);
  await knex.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique
    ON users (username)
    WHERE username IS NOT NULL
  `);
  await knex.raw(`
    CREATE TABLE IF NOT EXISTS auth_tokens (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
      token_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await knex.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_token_hash_unique
    ON auth_tokens (token_hash)
  `);
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS auth_tokens_user_purpose_idx
    ON auth_tokens (user_id, purpose, created_at DESC)
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS auth_tokens');
  await knex.raw('DROP INDEX IF EXISTS users_username_unique');
  await knex.raw(`
    ALTER TABLE users
      DROP COLUMN IF EXISTS username,
      DROP COLUMN IF EXISTS password_hash,
      DROP COLUMN IF EXISTS email_verified_at
  `);
}
