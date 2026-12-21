import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import type { Course } from 'src/app/course/entities/course.entity';

@Injectable()
export class EnrollmentRepository {
  constructor(private readonly db: DatabaseService) {}

  async enroll(userId: string, courseId: string): Promise<void> {
    await this.db.runQuery(
      `
        INSERT INTO course_enrollments (user_id, course_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING
      `,
      [userId, courseId],
    );
  }

  async unenroll(userId: string, courseId: string): Promise<void> {
    await this.db.runQuery(
      'DELETE FROM course_enrollments WHERE user_id = $1 AND course_id = $2',
      [userId, courseId],
    );
  }

  async isEnrolled(userId: string, courseId: string): Promise<boolean> {
    const result = await this.db.runQuery<{ exists: boolean }>(
      `
        SELECT EXISTS (
          SELECT 1 FROM course_enrollments
          WHERE user_id = $1 AND course_id = $2
        ) AS exists
      `,
      [userId, courseId],
    );
    return Boolean(result.rows[0]?.exists);
  }

  async listCatalog(): Promise<Course[]> {
    const result = await this.db.runQuery<Course>(
      `
        SELECT
          id,
          title,
          subtitle,
          description,
          created_by AS "createdBy",
          thumbnail_url AS "thumbnailUrl",
          status,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM courses
        WHERE status = 'published'
        ORDER BY updated_at DESC
      `,
    );
    return result.rows;
  }

  async listEnrolledCourses(userId: string): Promise<Course[]> {
    const result = await this.db.runQuery<Course>(
      `
        SELECT
          c.id,
          c.title,
          c.subtitle,
          c.description,
          c.created_by AS "createdBy",
          c.thumbnail_url AS "thumbnailUrl",
          c.status,
          c.created_at AS "createdAt",
          c.updated_at AS "updatedAt"
        FROM course_enrollments e
        INNER JOIN courses c ON c.id = e.course_id
        WHERE e.user_id = $1
        ORDER BY e.created_at DESC
      `,
      [userId],
    );
    return result.rows;
  }

  async findCourseIdForRoadmap(roadmapId: string): Promise<string | null> {
    const result = await this.db.runQuery<{ course_id: string }>(
      'SELECT course_id FROM course_roadmap WHERE roadmap_id = $1 LIMIT 1',
      [roadmapId],
    );
    return result.rows[0]?.course_id ?? null;
  }

  async findCourseIdForLesson(lessonId: string): Promise<string | null> {
    const result = await this.db.runQuery<{ course_id: string }>(
      `
        SELECT cr.course_id
        FROM roadmap_lesson rl
        INNER JOIN course_roadmap cr ON cr.roadmap_id = rl.roadmap_id
        WHERE rl.lesson_id = $1
        LIMIT 1
      `,
      [lessonId],
    );
    return result.rows[0]?.course_id ?? null;
  }
}
