import { DatabaseService } from 'src/database/database.service';
import { roadmapLessonRepository } from './roadmap_lesson.interface.repository';
import { createRoadmapLessonQuery } from '../query/createRoadmapLessonQuery';
import { deleteRoadmapLessonQuery } from '../query/deleteRoadmapLessonQuery';
import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

@Injectable()
export class roadmapLessonPGRepository implements roadmapLessonRepository {
  constructor(private readonly db: DatabaseService) {}
  async link(
    roadmapId: string,
    lessonId: string,
    client: PoolClient,
  ): Promise<void> {
    const { query, values } = createRoadmapLessonQuery(roadmapId, lessonId);
    await this.db.runQuery(query, values, client);
  }

  async unlink(
    roadmapId: string,
    lessonId: string,
    client: PoolClient,
  ): Promise<void> {
    const { query, values } = deleteRoadmapLessonQuery(roadmapId, lessonId);
    await this.db.runQuery(query, values, client);
  }

  async listLessonIds(roadmapId: string): Promise<string[]> {
    const result = await this.db.runQuery<{ lesson_id: string }>(
      `
        SELECT lesson_id
        FROM roadmap_lesson
        WHERE roadmap_id = $1
        ORDER BY lesson_order ASC
      `,
      [roadmapId],
    );
    return result.rows.map((row) => row.lesson_id);
  }

  async reorder(roadmapId: string, lessonIds: string[]): Promise<void> {
    await this.db.runInTransaction(async (client) => {
      await this.db.runQuery(
        `
          UPDATE roadmap_lesson
          SET lesson_order = lesson_order + 100000
          WHERE roadmap_id = $1
        `,
        [roadmapId],
        client,
      );
      for (const [index, lessonId] of lessonIds.entries()) {
        await this.db.runQuery(
          `
            UPDATE roadmap_lesson
            SET lesson_order = $3
            WHERE roadmap_id = $1 AND lesson_id = $2
          `,
          [roadmapId, lessonId, index + 1],
          client,
        );
      }
    });
  }
}
