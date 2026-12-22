import knex, { Knex } from 'knex';
import knexConfig from '../knexfile';

const NEW_TABLES = [
  'learner_profiles',
  'skills',
  'learner_skills',
  'job_targets',
  'job_target_skills',
  'ai_generations',
  'lesson_progress',
];

const CANONICAL_SLUGS = [
  'typescript',
  'nestjs',
  'postgresql',
  'rest-apis',
  'system-design',
  'testing',
  'docker',
  'git',
];

describe('Phase 3 schema (e2e)', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex(knexConfig.test);
  });

  afterAll(async () => {
    await db.migrate.latest();
    await db.destroy();
  });

  async function tableExists(tableName: string): Promise<boolean> {
    const result = await db.raw<{ rows: Array<{ exists: boolean }> }>(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = ?
        ) AS exists
      `,
      [tableName],
    );
    return Boolean(result.rows[0]?.exists);
  }

  it('creates the copilot tables and canonical skills', async () => {
    await db.migrate.latest();

    for (const tableName of NEW_TABLES) {
      await expect(tableExists(tableName)).resolves.toBe(true);
    }

    const skills = await db('skills').select('slug').orderBy('slug');
    expect(skills.map((row: { slug: string }) => row.slug)).toEqual(
      expect.arrayContaining(CANONICAL_SLUGS),
    );
  });

  it('rolls the copilot schema back without dropping core tables', async () => {
    await db.migrate.latest();
    while (await tableExists('skills')) {
      await db.migrate.down();
    }

    for (const tableName of NEW_TABLES) {
      await expect(tableExists(tableName)).resolves.toBe(false);
    }

    await expect(tableExists('users')).resolves.toBe(true);
    await expect(tableExists('courses')).resolves.toBe(true);
    await expect(tableExists('lessons')).resolves.toBe(true);

    await db.migrate.latest();
    await expect(tableExists('skills')).resolves.toBe(true);
  });
});

describe('Phase 6 schema (e2e)', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex(knexConfig.test);
  });

  afterAll(async () => {
    await db.migrate.latest();
    await db.destroy();
  });

  async function tableExists(tableName: string): Promise<boolean> {
    const result = await db.raw<{ rows: Array<{ exists: boolean }> }>(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = ?
        ) AS exists
      `,
      [tableName],
    );
    return Boolean(result.rows[0]?.exists);
  }

  it('creates document_chunks and rolls that table back', async () => {
    await db.migrate.latest();
    await expect(tableExists('document_chunks')).resolves.toBe(true);

    while (await tableExists('document_chunks')) {
      await db.migrate.down();
    }
    await expect(tableExists('document_chunks')).resolves.toBe(false);
    await expect(tableExists('skills')).resolves.toBe(true);

    await db.migrate.latest();
    await expect(tableExists('document_chunks')).resolves.toBe(true);
  });
});

describe('Password auth schema (e2e)', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex(knexConfig.test);
  });

  afterAll(async () => {
    await db.migrate.latest();
    await db.destroy();
  });

  async function tableExists(tableName: string): Promise<boolean> {
    const result = await db.raw<{ rows: Array<{ exists: boolean }> }>(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = ?
        ) AS exists
      `,
      [tableName],
    );
    return Boolean(result.rows[0]?.exists);
  }

  async function columnExists(
    tableName: string,
    columnName: string,
  ): Promise<boolean> {
    const result = await db.raw<{ rows: Array<{ exists: boolean }> }>(
      `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = ?
            AND column_name = ?
        ) AS exists
      `,
      [tableName, columnName],
    );
    return Boolean(result.rows[0]?.exists);
  }

  it('adds password login columns and the auth token table', async () => {
    await db.migrate.latest();

    await expect(columnExists('users', 'username')).resolves.toBe(true);
    await expect(columnExists('users', 'password_hash')).resolves.toBe(true);
    await expect(columnExists('users', 'email_verified_at')).resolves.toBe(
      true,
    );
    await expect(tableExists('auth_tokens')).resolves.toBe(true);
  });

  it('rolls password auth schema back without dropping users', async () => {
    await db.migrate.latest();

    while (
      (await tableExists('auth_tokens')) ||
      (await columnExists('users', 'username'))
    ) {
      await db.migrate.down();
    }

    await expect(tableExists('auth_tokens')).resolves.toBe(false);
    await expect(columnExists('users', 'username')).resolves.toBe(false);
    await expect(tableExists('users')).resolves.toBe(true);

    await db.migrate.latest();
    await expect(tableExists('auth_tokens')).resolves.toBe(true);
  });
});
