import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import type { ProgressStatus } from './progress-status.types';

export type LessonProgressRecord = {
  userId: string;
  lessonId: string;
  status: ProgressStatus;
  updatedAt: string;
};

export type ProgressRollup = {
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  percentComplete: number;
};

@Injectable()
export class ProgressRepository {
  constructor(private readonly db: DatabaseService) {}

  async findLessonProgress(
    userId: string,
    lessonId: string,
  ): Promise<LessonProgressRecord | null> {
    const result = await this.db.runQuery<LessonProgressRecord>(
      `
        SELECT
          user_id AS "userId",
          lesson_id AS "lessonId",
          status,
          updated_at AS "updatedAt"
        FROM lesson_progress
        WHERE user_id = $1 AND lesson_id = $2
      `,
      [userId, lessonId],
    );
    return result.rows[0] ?? null;
  }

  async upsertLessonProgress(
    userId: string,
    lessonId: string,
    status: ProgressStatus,
  ): Promise<LessonProgressRecord> {
    const result = await this.db.runQuery<LessonProgressRecord>(
      `
        INSERT INTO lesson_progress (user_id, lesson_id, status)
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, lesson_id) DO UPDATE SET
          status = EXCLUDED.status,
          updated_at = NOW()
        RETURNING
          user_id AS "userId",
          lesson_id AS "lessonId",
          status,
          updated_at AS "updatedAt"
      `,
      [userId, lessonId, status],
    );
    return result.rows[0];
  }

  async rollupForLessons(
    userId: string,
    lessonIds: string[],
  ): Promise<ProgressRollup> {
    if (lessonIds.length === 0) {
      return {
        totalLessons: 0,
        completedLessons: 0,
        inProgressLessons: 0,
        percentComplete: 0,
      };
    }

    const result = await this.db.runQuery<{
      completed: string;
      in_progress: string;
    }>(
      `
        SELECT
          COUNT(*) FILTER (WHERE status = 'completed')::text AS completed,
          COUNT(*) FILTER (WHERE status = 'in_progress')::text AS in_progress
        FROM lesson_progress
        WHERE user_id = $1 AND lesson_id = ANY($2::uuid[])
      `,
      [userId, lessonIds],
    );
    const completedLessons = Number(result.rows[0]?.completed ?? 0);
    const inProgressLessons = Number(result.rows[0]?.in_progress ?? 0);
    const totalLessons = lessonIds.length;
    return {
      totalLessons,
      completedLessons,
      inProgressLessons,
      percentComplete:
        totalLessons === 0
          ? 0
          : Math.round((completedLessons / totalLessons) * 100),
    };
  }

  async listRoadmapLessonIds(roadmapId: string): Promise<string[]> {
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

  async listCourseLessonIds(courseId: string): Promise<string[]> {
    const result = await this.db.runQuery<{ lesson_id: string }>(
      `
        SELECT rl.lesson_id
        FROM course_roadmap cr
        INNER JOIN roadmap_lesson rl ON rl.roadmap_id = cr.roadmap_id
        WHERE cr.course_id = $1
        ORDER BY cr.roadmap_order ASC, rl.lesson_order ASC
      `,
      [courseId],
    );
    return result.rows.map((row) => row.lesson_id);
  }
}
