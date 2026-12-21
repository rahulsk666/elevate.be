import { Injectable } from '@nestjs/common';
import { Course } from 'src/app/course/entities/course.entity';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class SuggestionsRepository {
  constructor(private readonly db: DatabaseService) {}

  async findLibraryMatches(userId: string, goal: string): Promise<Course[]> {
    const tokens = goal
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 3);
    const patterns = (tokens.length ? tokens : [goal]).map(
      (token) => `%${token}%`,
    );

    const result = await this.db.runQuery<Course>(
      `
        SELECT
          id,
          title,
          subtitle,
          description,
          status,
          created_by AS "createdBy",
          thumbnail_url AS "thumbnailUrl",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM courses
        WHERE created_by = $1
          AND (
            title ILIKE ANY($2::text[])
            OR COALESCE(description, '') ILIKE ANY($2::text[])
          )
        ORDER BY updated_at DESC
      `,
      [userId, patterns],
    );
    return result.rows;
  }
}
