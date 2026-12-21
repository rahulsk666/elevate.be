import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'courses_created_by_title_unique'
      ) THEN
        ALTER TABLE courses
          ADD CONSTRAINT courses_created_by_title_unique UNIQUE (created_by, title);
      END IF;
    END $$;
  `);

  await knex.raw(
    'CREATE INDEX IF NOT EXISTS courses_created_by_idx ON courses (created_by);',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS roadmaps_created_by_idx ON roadmaps (created_by);',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS lessons_created_by_idx ON lessons (created_by);',
  );

  await knex.raw(`
    ALTER TABLE course_roadmap
      ALTER COLUMN created_at TYPE TIMESTAMPTZ
      USING created_at AT TIME ZONE 'UTC';
  `);
  await knex.raw(`
    ALTER TABLE roadmap_lesson
      ALTER COLUMN created_at TYPE TIMESTAMPTZ
      USING created_at AT TIME ZONE 'UTC';
  `);

  await knex.raw(`
    UPDATE lessons SET created_by = (
      SELECT r.created_by
      FROM roadmap_lesson rl
      INNER JOIN roadmaps r ON r.id = rl.roadmap_id
      WHERE rl.lesson_id = lessons.id
      LIMIT 1
    )
    WHERE created_by IS NULL;
  `);

  await knex.raw(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM lessons WHERE created_by IS NULL) THEN
        ALTER TABLE lessons ALTER COLUMN created_by SET NOT NULL;
      END IF;
    END $$;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(
    'ALTER TABLE lessons ALTER COLUMN created_by DROP NOT NULL;',
  );
  await knex.raw(
    'ALTER TABLE roadmap_lesson ALTER COLUMN created_at TYPE TIMESTAMP USING created_at::timestamp;',
  );
  await knex.raw(
    'ALTER TABLE course_roadmap ALTER COLUMN created_at TYPE TIMESTAMP USING created_at::timestamp;',
  );
  await knex.raw('DROP INDEX IF EXISTS lessons_created_by_idx;');
  await knex.raw('DROP INDEX IF EXISTS roadmaps_created_by_idx;');
  await knex.raw('DROP INDEX IF EXISTS courses_created_by_idx;');
  await knex.raw(
    'ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_created_by_title_unique;',
  );
}
