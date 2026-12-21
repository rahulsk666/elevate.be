import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { toVectorLiteral } from './vector';

export type LessonSearchHit = {
  lessonId: string;
  title: string;
  description: string | null;
  snippet: string;
};

export type ChunkSearchHit = LessonSearchHit & {
  chunkId: string;
};

@Injectable()
export class SearchRepository {
  constructor(private readonly db: DatabaseService) {}

  async searchLessonsFts(
    userId: string,
    query: string,
    limit: number,
  ): Promise<LessonSearchHit[]> {
    const result = await this.db.runQuery<LessonSearchHit>(
      `
        SELECT
          id AS "lessonId",
          title,
          description,
          left(trim(both FROM coalesce(title, '') || ' ' || coalesce(description, '')), 240) AS snippet
        FROM lessons
        WHERE created_by = $1
          AND search_vector @@ plainto_tsquery('english', $2)
        ORDER BY ts_rank(search_vector, plainto_tsquery('english', $2)) DESC
        LIMIT $3
      `,
      [userId, query, limit],
    );
    return result.rows;
  }

  async searchChunks(
    userId: string,
    embedding: number[],
    limit: number,
  ): Promise<ChunkSearchHit[]> {
    const result = await this.db.runQuery<ChunkSearchHit>(
      `
        SELECT
          dc.id AS "chunkId",
          dc.lesson_id AS "lessonId",
          l.title,
          l.description,
          left(dc.content, 240) AS snippet
        FROM document_chunks dc
        INNER JOIN lessons l ON l.id = dc.lesson_id
        WHERE dc.user_id = $1
          AND dc.embedding IS NOT NULL
        ORDER BY dc.embedding OPERATOR(extensions.<=>) $2::extensions.vector
        LIMIT $3
      `,
      [userId, toVectorLiteral(embedding), limit],
    );
    return result.rows;
  }

  async upsertChunk(params: {
    userId: string;
    lessonId: string;
    content: string;
    embedding: number[] | null;
  }): Promise<void> {
    await this.db.runQuery(
      `
        INSERT INTO document_chunks (user_id, lesson_id, content, embedding)
        VALUES ($1, $2, $3, $4::text::extensions.vector)
        ON CONFLICT (lesson_id) DO UPDATE SET
          user_id = EXCLUDED.user_id,
          content = EXCLUDED.content,
          embedding = EXCLUDED.embedding,
          updated_at = NOW()
      `,
      [
        params.userId,
        params.lessonId,
        params.content,
        params.embedding ? toVectorLiteral(params.embedding) : null,
      ],
    );
  }

  async deleteChunkForLesson(lessonId: string): Promise<void> {
    await this.db.runQuery('DELETE FROM document_chunks WHERE lesson_id = $1', [
      lessonId,
    ]);
  }

  async listOwnerLessons(userId: string): Promise<
    Array<{
      id: string;
      createdBy: string;
      title: string;
      description: string | null;
    }>
  > {
    const result = await this.db.runQuery<{
      id: string;
      createdBy: string;
      title: string;
      description: string | null;
    }>(
      `
        SELECT
          id,
          created_by AS "createdBy",
          title,
          description
        FROM lessons
        WHERE created_by = $1
      `,
      [userId],
    );
    return result.rows;
  }
}
