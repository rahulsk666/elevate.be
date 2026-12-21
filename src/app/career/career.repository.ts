import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import type { MappedJobSkill } from './career.mapper';

export type JobTargetRecord = {
  id: string;
  userId: string;
  title: string;
  jdText: string | null;
};

@Injectable()
export class CareerRepository {
  constructor(private readonly db: DatabaseService) {}

  async createTarget(params: {
    userId: string;
    title: string;
    jdText?: string;
  }): Promise<JobTargetRecord> {
    const result = await this.db.runQuery<JobTargetRecord>(
      `
        INSERT INTO job_targets (user_id, title, jd_text)
        VALUES ($1, $2, $3)
        RETURNING
          id,
          user_id AS "userId",
          title,
          jd_text AS "jdText"
      `,
      [params.userId, params.title, params.jdText ?? null],
    );
    return result.rows[0];
  }

  async listTargets(userId: string): Promise<JobTargetRecord[]> {
    const result = await this.db.runQuery<JobTargetRecord>(
      `
        SELECT
          id,
          user_id AS "userId",
          title,
          jd_text AS "jdText"
        FROM job_targets
        WHERE user_id = $1
        ORDER BY created_at DESC
      `,
      [userId],
    );
    return result.rows;
  }

  async findTargetForOwner(
    id: string,
    userId: string,
  ): Promise<JobTargetRecord | null> {
    const result = await this.db.runQuery<JobTargetRecord>(
      `
        SELECT
          id,
          user_id AS "userId",
          title,
          jd_text AS "jdText"
        FROM job_targets
        WHERE id = $1 AND user_id = $2
      `,
      [id, userId],
    );
    return result.rows[0] ?? null;
  }

  async replaceTargetSkills(
    jobTargetId: string,
    skills: MappedJobSkill[],
  ): Promise<void> {
    await this.db.runInTransaction(async (client) => {
      await this.db.runQuery(
        'DELETE FROM job_target_skills WHERE job_target_id = $1',
        [jobTargetId],
        client,
      );
      for (const skill of skills) {
        await this.db.runQuery(
          `
            INSERT INTO job_target_skills (job_target_id, skill_id, requirement)
            VALUES ($1, $2, $3)
          `,
          [jobTargetId, skill.skillId, skill.requirement],
          client,
        );
      }
    });
  }

  async listTargetSkills(jobTargetId: string): Promise<MappedJobSkill[]> {
    const result = await this.db.runQuery<MappedJobSkill>(
      `
        SELECT
          s.id AS "skillId",
          s.slug,
          s.name,
          jts.requirement
        FROM job_target_skills jts
        INNER JOIN skills s ON s.id = jts.skill_id
        WHERE jts.job_target_id = $1
        ORDER BY s.name ASC
      `,
      [jobTargetId],
    );
    return result.rows;
  }
}
