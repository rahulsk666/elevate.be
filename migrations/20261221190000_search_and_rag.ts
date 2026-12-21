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
  await knex.raw('CREATE SCHEMA IF NOT EXISTS extensions');
  await knex.raw(
    'CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions',
  );

  await knex.raw(`
    ALTER TABLE courses
      ADD COLUMN IF NOT EXISTS search_vector tsvector
      GENERATED ALWAYS AS (
        to_tsvector(
          'english',
          coalesce(title, '') || ' ' || coalesce(subtitle, '') || ' ' || coalesce(description, '')
        )
      ) STORED
  `);
  await knex.raw(`
    ALTER TABLE roadmaps
      ADD COLUMN IF NOT EXISTS search_vector tsvector
      GENERATED ALWAYS AS (
        to_tsvector(
          'english',
          coalesce(title, '') || ' ' || coalesce(subtitle, '') || ' ' || coalesce(description, '')
        )
      ) STORED
  `);
  await knex.raw(`
    ALTER TABLE lessons
      ADD COLUMN IF NOT EXISTS search_vector tsvector
      GENERATED ALWAYS AS (
        to_tsvector(
          'english',
          coalesce(title, '') || ' ' || coalesce(description, '')
        )
      ) STORED
  `);

  await knex.raw(
    'CREATE INDEX IF NOT EXISTS courses_search_vector_idx ON courses USING GIN (search_vector)',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS roadmaps_search_vector_idx ON roadmaps USING GIN (search_vector)',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS lessons_search_vector_idx ON lessons USING GIN (search_vector)',
  );

  await knex.raw(`
    CREATE TABLE IF NOT EXISTS document_chunks (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id UUID NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      embedding extensions.vector(768),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS document_chunks_user_id_idx ON document_chunks (user_id)',
  );
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
      ON document_chunks
      USING hnsw (embedding extensions.vector_cosine_ops)
  `);

  await knex.raw(`
    INSERT INTO document_chunks (user_id, lesson_id, content)
    SELECT
      created_by,
      id,
      trim(both FROM coalesce(title, '') || ' ' || coalesce(description, ''))
    FROM lessons
    WHERE created_by IS NOT NULL
    ON CONFLICT (lesson_id) DO NOTHING
  `);

  await dropKindConstraint(knex);
  await knex.raw(`
    ALTER TABLE ai_generations
      ADD CONSTRAINT ai_generations_kind_check
      CHECK (kind IN ('planner', 'career', 'suggestion', 'tutor'))
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS document_chunks');
  await knex.raw('DROP INDEX IF EXISTS lessons_search_vector_idx');
  await knex.raw('DROP INDEX IF EXISTS roadmaps_search_vector_idx');
  await knex.raw('DROP INDEX IF EXISTS courses_search_vector_idx');
  await knex.raw('ALTER TABLE lessons DROP COLUMN IF EXISTS search_vector');
  await knex.raw('ALTER TABLE roadmaps DROP COLUMN IF EXISTS search_vector');
  await knex.raw('ALTER TABLE courses DROP COLUMN IF EXISTS search_vector');

  await dropKindConstraint(knex);
  await knex.raw(`
    ALTER TABLE ai_generations
      ADD CONSTRAINT ai_generations_kind_check
      CHECK (kind IN ('planner', 'career', 'suggestion'))
  `);
}
