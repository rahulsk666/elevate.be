import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpsertLearnerProfileDto } from './dto/upsert-learner-profile.dto';
import { UpsertLearnerSkillsDto } from './dto/upsert-learner-skills.dto';
import { LearnerProfile } from './entities/learner-profile.entity';
import { LearnerSkill, Skill } from './entities/skill.entity';

@Injectable()
export class LearnerService {
  constructor(private readonly db: DatabaseService) {}

  async listSkills(): Promise<Skill[]> {
    const result = await this.db.runQuery<Skill>(
      `
        SELECT id, slug, name, category
        FROM skills
        ORDER BY name ASC
      `,
    );
    return result.rows;
  }

  async createSkill(dto: CreateSkillDto): Promise<Skill> {
    const name = dto.name.trim().replace(/\s+/g, ' ');
    const slug = this.toSkillSlug(name);
    if (!name || !slug) {
      throw new BadRequestException('Skill name is required');
    }

    const existing = await this.db.runQuery<Skill>(
      `
        SELECT id, slug, name, category
        FROM skills
        WHERE slug = $1 OR LOWER(name) = LOWER($2)
        LIMIT 1
      `,
      [slug, name],
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }

    const category = dto.category?.trim() || null;
    const inserted = await this.db.runQuery<Skill>(
      `
        INSERT INTO skills (slug, name, category)
        VALUES ($1, $2, $3)
        ON CONFLICT (slug) DO UPDATE SET updated_at = skills.updated_at
        RETURNING id, slug, name, category
      `,
      [slug, name, category],
    );
    return inserted.rows[0];
  }

  async getProfile(userId: string): Promise<LearnerProfile> {
    const result = await this.db.runQuery<LearnerProfile>(
      `
        SELECT
          id,
          user_id AS "userId",
          headline,
          target_role AS "targetRole",
          weekly_hours AS "weeklyHours",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM learner_profiles
        WHERE user_id = $1
      `,
      [userId],
    );
    const profile = result.rows[0];
    if (!profile) {
      throw new NotFoundException('Learner profile not found');
    }
    return profile;
  }

  async getProfileOrNull(userId: string): Promise<LearnerProfile | null> {
    try {
      return await this.getProfile(userId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return null;
      }
      throw error;
    }
  }

  async upsertProfile(
    userId: string,
    dto: UpsertLearnerProfileDto,
  ): Promise<LearnerProfile> {
    const result = await this.db.runQuery<LearnerProfile>(
      `
        INSERT INTO learner_profiles (user_id, headline, target_role, weekly_hours)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id) DO UPDATE SET
          headline = EXCLUDED.headline,
          target_role = EXCLUDED.target_role,
          weekly_hours = EXCLUDED.weekly_hours,
          updated_at = NOW()
        RETURNING
          id,
          user_id AS "userId",
          headline,
          target_role AS "targetRole",
          weekly_hours AS "weeklyHours",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
      `,
      [
        userId,
        dto.headline ?? null,
        dto.targetRole ?? null,
        dto.weeklyHours ?? null,
      ],
    );
    return result.rows[0];
  }

  async getSkills(userId: string): Promise<LearnerSkill[]> {
    const result = await this.db.runQuery<LearnerSkill>(
      `
        SELECT
          s.id AS "skillId",
          s.slug,
          s.name,
          s.category,
          ls.proficiency
        FROM learner_skills ls
        INNER JOIN skills s ON s.id = ls.skill_id
        WHERE ls.user_id = $1
        ORDER BY s.name ASC
      `,
      [userId],
    );
    return result.rows;
  }

  async replaceSkills(
    userId: string,
    dto: UpsertLearnerSkillsDto,
  ): Promise<LearnerSkill[]> {
    const skillIds = dto.skills.map((item) => item.skillId);
    if (new Set(skillIds).size !== skillIds.length) {
      throw new BadRequestException('Duplicate skill ids are not allowed');
    }

    if (skillIds.length > 0) {
      const existing = await this.db.runQuery<{ id: string }>(
        'SELECT id FROM skills WHERE id = ANY($1::uuid[])',
        [skillIds],
      );
      if (existing.rows.length !== skillIds.length) {
        throw new BadRequestException('One or more skills do not exist');
      }
    }

    await this.db.runInTransaction(async (client) => {
      await this.db.runQuery(
        'DELETE FROM learner_skills WHERE user_id = $1',
        [userId],
        client,
      );
      for (const item of dto.skills) {
        await this.db.runQuery(
          `
            INSERT INTO learner_skills (user_id, skill_id, proficiency)
            VALUES ($1, $2, $3)
          `,
          [userId, item.skillId, item.proficiency],
          client,
        );
      }
    });

    return this.getSkills(userId);
  }

  async upsertHaveSkills(userId: string, skillIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(skillIds)];
    for (const skillId of uniqueIds) {
      await this.db.runQuery(
        `
          INSERT INTO learner_skills (user_id, skill_id, proficiency)
          VALUES ($1, $2, 'have')
          ON CONFLICT (user_id, skill_id) DO UPDATE SET
            proficiency = 'have',
            updated_at = NOW()
        `,
        [userId, skillId],
      );
    }
  }

  private toSkillSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
