import { Injectable } from '@nestjs/common';
import { courseRoadmapRepository } from './course_roadmap.interface.repository';
import { DatabaseService } from 'src/database/database.service';
import { createCourseRoadmapQuery } from '../query/createCourseRoadmapQuery';
import { deleteCourseRoadmapQuery } from '../query/deleteCourseRoadmapQuery';
import { PoolClient } from 'pg';

@Injectable()
export class courseRoadmapPGRepository implements courseRoadmapRepository {
  constructor(private readonly db: DatabaseService) {}
  async link(
    courseId: string,
    roadmapId: string,
    client: PoolClient,
  ): Promise<void> {
    const { query, values } = createCourseRoadmapQuery(courseId, roadmapId);
    await this.db.runQuery(query, values, client);
  }

  async unlink(
    courseId: string,
    roadmapId: string,
    client: PoolClient,
  ): Promise<void> {
    const { query, values } = deleteCourseRoadmapQuery(courseId, roadmapId);
    await this.db.runQuery(query, values, client);
  }

  async listRoadmapIds(courseId: string): Promise<string[]> {
    const result = await this.db.runQuery<{ roadmap_id: string }>(
      `
        SELECT roadmap_id
        FROM course_roadmap
        WHERE course_id = $1
        ORDER BY roadmap_order ASC
      `,
      [courseId],
    );
    return result.rows.map((row) => row.roadmap_id);
  }

  async reorder(courseId: string, roadmapIds: string[]): Promise<void> {
    await this.db.runInTransaction(async (client) => {
      await this.db.runQuery(
        `
          UPDATE course_roadmap
          SET roadmap_order = roadmap_order + 100000
          WHERE course_id = $1
        `,
        [courseId],
        client,
      );
      for (const [index, roadmapId] of roadmapIds.entries()) {
        await this.db.runQuery(
          `
            UPDATE course_roadmap
            SET roadmap_order = $3
            WHERE course_id = $1 AND roadmap_id = $2
          `,
          [courseId, roadmapId, index + 1],
          client,
        );
      }
    });
  }
}
