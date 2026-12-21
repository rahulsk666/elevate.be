import type { Knex } from 'knex';

async function dropKindConstraint(knex: Knex): Promise<void> {
  await knex.raw(`
    DO $$
    DECLARE
      constraint_name text;
    BEGIN
      SELECT con.conname INTO constraint_name
      FROM pg_constraint con
      INNER JOIN pg_class rel ON rel.oid = con.conrelid
      WHERE rel.relname = 'ai_generations'
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ILIKE '%kind%';
      IF constraint_name IS NOT NULL THEN
        EXECUTE format(
          'ALTER TABLE ai_generations DROP CONSTRAINT %I',
          constraint_name
        );
      END IF;
    END $$;
  `);
}

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE IF NOT EXISTS quizzes (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
      roadmap_id UUID REFERENCES roadmaps(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (
        (lesson_id IS NOT NULL AND roadmap_id IS NULL)
        OR (lesson_id IS NULL AND roadmap_id IS NOT NULL)
      )
    )
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS quizzes_user_id_idx ON quizzes (user_id)',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS quizzes_lesson_id_idx ON quizzes (lesson_id)',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS quiz_questions (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
      prompt TEXT NOT NULL,
      choices JSONB NOT NULL,
      correct_index INT NOT NULL,
      explanation TEXT,
      question_order INT NOT NULL,
      UNIQUE (quiz_id, question_order)
    )
  `);

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      answers JSONB NOT NULL,
      score INT NOT NULL,
      total INT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS quiz_attempts_user_id_idx ON quiz_attempts (user_id)',
  );

  await dropKindConstraint(knex);
  await knex.raw(`
    ALTER TABLE ai_generations
      ADD CONSTRAINT ai_generations_kind_check
      CHECK (kind IN ('planner', 'career', 'suggestion', 'tutor', 'quiz'))
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS quiz_attempts');
  await knex.raw('DROP TABLE IF EXISTS quiz_questions');
  await knex.raw('DROP TABLE IF EXISTS quizzes');
  await knex.raw(`DELETE FROM ai_generations WHERE kind = 'quiz'`);

  await dropKindConstraint(knex);
  await knex.raw(`
    ALTER TABLE ai_generations
      ADD CONSTRAINT ai_generations_kind_check
      CHECK (kind IN ('planner', 'career', 'suggestion', 'tutor'))
  `);
}
