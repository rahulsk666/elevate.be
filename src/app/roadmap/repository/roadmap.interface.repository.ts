import { PoolClient } from 'pg';
import { Roadmap } from '../entities/roadmap.entity';
import { CreateRoadmapRecord } from '../types/create-roadmap-record.types';
import { UpdateRoadmapRecord } from '../types/update-roadmap-record.types';

export const ROADMAP_REPOSITOTY = 'ROADMAP_REPOSITORY';

export interface roadmapRepository {
  create(roadmap: CreateRoadmapRecord, client?: PoolClient): Promise<Roadmap>;
  findAll(userId: string): Promise<Roadmap[]>;
  findByTitle(title: string, userId: string): Promise<Roadmap[]>;
  findById(id: string): Promise<Roadmap | null>;
  findByCourse(course_id: string, userId: string): Promise<Roadmap[]>;
  findByCourseId(course_id: string): Promise<Roadmap[]>;
  update(id: string, roadmap: UpdateRoadmapRecord): Promise<Roadmap>;
  delete(id: string): Promise<boolean>;
}
