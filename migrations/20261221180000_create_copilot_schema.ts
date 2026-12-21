import type { Knex } from 'knex';

const CANONICAL_SKILLS = [
  ['typescript', 'TypeScript', 'language'],
  ['nestjs', 'NestJS', 'framework'],
  ['postgresql', 'PostgreSQL', 'database'],
  ['rest-apis', 'REST APIs', 'backend'],
  ['system-design', 'System design', 'architecture'],
  ['testing', 'Testing', 'quality'],
  ['docker', 'Docker', 'devops'],
  ['git', 'Git', 'tooling'],
] as const;

export async function up(knex: Knex): Promise<void> {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS learner_profiles (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      headline TEXT,
      target_role TEXT,
      weekly_hours INT CHECK (weekly_hours IS NULL OR weekly_hours >= 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS skills (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS learner_skills (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      proficiency TEXT NOT NULL
        CHECK (proficiency IN ('have', 'partial', 'missing')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, skill_id)
    );
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS learner_skills_skill_id_idx ON learner_skills (skill_id);',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS job_targets (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      jd_text TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS job_targets_user_id_idx ON job_targets (user_id);',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS job_target_skills (
      job_target_id UUID NOT NULL REFERENCES job_targets(id) ON DELETE CASCADE,
      skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      requirement TEXT NOT NULL
        CHECK (requirement IN ('must', 'nice')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (job_target_id, skill_id)
    );
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS job_target_skills_skill_id_idx ON job_target_skills (skill_id);',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS ai_generations (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL
        CHECK (kind IN ('planner', 'career', 'suggestion')),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'succeeded', 'failed', 'confirmed')),
      prompt_version TEXT,
      input JSONB,
      output JSONB,
      error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS ai_generations_user_id_idx ON ai_generations (user_id);',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS lesson_progress (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'not_started'
        CHECK (status IN ('not_started', 'in_progress', 'completed')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, lesson_id)
    );
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS lesson_progress_lesson_id_idx ON lesson_progress (lesson_id);',
  );

  for (const [slug, name, category] of CANONICAL_SKILLS) {
    await knex.raw(
      `
        INSERT INTO skills (slug, name, category)
        VALUES (?, ?, ?)
        ON CONFLICT (slug) DO NOTHING
      `,
      [slug, name, category],
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS lesson_progress;');
  await knex.raw('DROP TABLE IF EXISTS ai_generations;');
  await knex.raw('DROP TABLE IF EXISTS job_target_skills;');
  await knex.raw('DROP TABLE IF EXISTS job_targets;');
  await knex.raw('DROP TABLE IF EXISTS learner_skills;');
  await knex.raw('DROP TABLE IF EXISTS skills;');
  await knex.raw('DROP TABLE IF EXISTS learner_profiles;');
}
