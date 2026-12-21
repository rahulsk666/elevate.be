import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';

export type AiGenerationKind =
  'planner' | 'career' | 'suggestion' | 'tutor' | 'quiz';

export type AiGenerationRecord = {
  id: string;
  userId: string;
  kind: string;
  status: string;
  promptVersion: string | null;
  input: unknown;
  output: unknown;
  error: string | null;
};

@Injectable()
export class AiGenerationRepository {
  constructor(private readonly db: DatabaseService) {}

  async createPending(params: {
    userId: string;
    kind: AiGenerationKind;
    promptVersion: string;
    input: unknown;
  }): Promise<AiGenerationRecord> {
    const result = await this.db.runQuery<AiGenerationRecord>(
      `
        INSERT INTO ai_generations (user_id, kind, status, prompt_version, input)
        VALUES ($1, $2, 'pending', $3, $4::jsonb)
        RETURNING
          id,
          user_id AS "userId",
          kind,
          status,
          prompt_version AS "promptVersion",
          input,
          output,
          error
      `,
      [
        params.userId,
        params.kind,
        params.promptVersion,
        JSON.stringify(params.input),
      ],
    );
    return result.rows[0];
  }

  async markSucceeded(
    id: string,
    output: unknown,
  ): Promise<AiGenerationRecord> {
    const result = await this.db.runQuery<AiGenerationRecord>(
      `
        UPDATE ai_generations
        SET status = 'succeeded', output = $2::jsonb, error = NULL, updated_at = NOW()
        WHERE id = $1
        RETURNING
          id,
          user_id AS "userId",
          kind,
          status,
          prompt_version AS "promptVersion",
          input,
          output,
          error
      `,
      [id, JSON.stringify(output)],
    );
    return result.rows[0];
  }

  async markFailed(id: string, error: string, output?: unknown): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE ai_generations
        SET status = 'failed', error = $2, output = $3::jsonb, updated_at = NOW()
        WHERE id = $1
      `,
      [id, error, output === undefined ? null : JSON.stringify(output)],
    );
  }

  async findByIdForOwner(
    id: string,
    userId: string,
  ): Promise<AiGenerationRecord | null> {
    const result = await this.db.runQuery<AiGenerationRecord>(
      `
        SELECT
          id,
          user_id AS "userId",
          kind,
          status,
          prompt_version AS "promptVersion",
          input,
          output,
          error
        FROM ai_generations
        WHERE id = $1 AND user_id = $2
      `,
      [id, userId],
    );
    return result.rows[0] ?? null;
  }

  async markConfirmed(id: string, output: unknown): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE ai_generations
        SET status = 'confirmed', output = $2::jsonb, updated_at = NOW()
        WHERE id = $1
      `,
      [id, JSON.stringify(output)],
    );
  }
}
