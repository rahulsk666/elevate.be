import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class AnalyticsRepository {
  constructor(private readonly db: DatabaseService) {}

  async listAccessibleCourseIds(userId: string): Promise<string[]> {
    const result = await this.db.runQuery<{ id: string }>(
      `
        SELECT id FROM courses WHERE created_by = $1
        UNION
        SELECT course_id AS id FROM course_enrollments WHERE user_id = $1
      `,
      [userId],
    );
    return result.rows.map((row) => row.id);
  }

  async completionForUser(userId: string, courseIds: string[]) {
    if (courseIds.length === 0) {
      return {
        totalLessons: 0,
        completedLessons: 0,
        inProgressLessons: 0,
        percentComplete: 0,
      };
    }
    const result = await this.db.runQuery<{
      total: string;
      completed: string;
      in_progress: string;
    }>(
      `
        SELECT
          COUNT(DISTINCT rl.lesson_id)::text AS total,
          COUNT(DISTINCT lp.lesson_id) FILTER (WHERE lp.status = 'completed')::text AS completed,
          COUNT(DISTINCT lp.lesson_id) FILTER (WHERE lp.status = 'in_progress')::text AS in_progress
        FROM course_roadmap cr
        INNER JOIN roadmap_lesson rl ON rl.roadmap_id = cr.roadmap_id
        LEFT JOIN lesson_progress lp
          ON lp.lesson_id = rl.lesson_id AND lp.user_id = $1
        WHERE cr.course_id = ANY($2::uuid[])
      `,
      [userId, courseIds],
    );
    const totalLessons = Number(result.rows[0]?.total ?? 0);
    const completedLessons = Number(result.rows[0]?.completed ?? 0);
    const inProgressLessons = Number(result.rows[0]?.in_progress ?? 0);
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

  async recentActivity(userId: string) {
    const result = await this.db.runQuery<{
      lessonId: string;
      title: string;
      status: string;
      updatedAt: string;
    }>(
      `
        SELECT
          lp.lesson_id AS "lessonId",
          l.title,
          lp.status,
          lp.updated_at AS "updatedAt"
        FROM lesson_progress lp
        INNER JOIN lessons l ON l.id = lp.lesson_id
        WHERE lp.user_id = $1
        ORDER BY lp.updated_at DESC
        LIMIT 10
      `,
      [userId],
    );
    return result.rows;
  }

  async quizStats(userId: string) {
    const result = await this.db.runQuery<{
      attempts: string;
      average_score: string | null;
    }>(
      `
        SELECT
          COUNT(*)::text AS attempts,
          AVG(CASE WHEN total = 0 THEN 0 ELSE (score::float / total) * 100 END)::text AS average_score
        FROM quiz_attempts
        WHERE user_id = $1
      `,
      [userId],
    );
    return {
      attempts: Number(result.rows[0]?.attempts ?? 0),
      averagePercent: Math.round(Number(result.rows[0]?.average_score ?? 0)),
    };
  }

  async weakTopics(userId: string) {
    const result = await this.db.runQuery<{
      quizId: string;
      title: string;
      averagePercent: string;
    }>(
      `
        SELECT
          q.id AS "quizId",
          q.title,
          AVG(CASE WHEN a.total = 0 THEN 0 ELSE (a.score::float / a.total) * 100 END)::text AS "averagePercent"
        FROM quiz_attempts a
        INNER JOIN quizzes q ON q.id = a.quiz_id
        WHERE a.user_id = $1
        GROUP BY q.id, q.title
        HAVING AVG(CASE WHEN a.total = 0 THEN 0 ELSE (a.score::float / a.total) * 100 END) < 70
        ORDER BY AVG(CASE WHEN a.total = 0 THEN 0 ELSE (a.score::float / a.total) * 100 END) ASC
        LIMIT 5
      `,
      [userId],
    );
    return result.rows.map((row) => ({
      quizId: row.quizId,
      title: row.title,
      averagePercent: Math.round(Number(row.averagePercent)),
    }));
  }

  async suggestionSources(userId: string, courseIds: string[]) {
    if (courseIds.length === 0) {
      return [];
    }
    const result = await this.db.runQuery<{
      lessonId: string;
      title: string;
      description: string | null;
    }>(
      `
        SELECT DISTINCT l.id AS "lessonId", l.title, l.description
        FROM course_roadmap cr
        INNER JOIN roadmap_lesson rl ON rl.roadmap_id = cr.roadmap_id
        INNER JOIN lessons l ON l.id = rl.lesson_id
        WHERE cr.course_id = ANY($1::uuid[])
        ORDER BY l.title ASC
        LIMIT 20
      `,
      [courseIds],
    );
    return result.rows;
  }
}
