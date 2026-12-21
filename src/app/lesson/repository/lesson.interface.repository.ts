import { PoolClient } from 'pg';
import { Lesson } from '../entities/lesson.entity';
import { CreateLessonRecord } from '../types/create-lessson-record.types';
import { UpdateLessonRecord } from '../types/update-lesson-record.ts';

export const LESSON_REPOSITORY = 'LESSON_REPOSITORY';

export interface lessonRepository {
  create(lesson: CreateLessonRecord, client?: PoolClient): Promise<Lesson>;
  findAll(userId: string): Promise<Lesson[]>;
  findByTitle(title: string, userId: string): Promise<Lesson[]>;
  findById(id: string): Promise<Lesson | null>;
  findByRoadmap(roadmap_id: string, userId: string): Promise<Lesson[]>;
  findByRoadmapId(roadmap_id: string): Promise<Lesson[]>;
  update(id: string, lesson: UpdateLessonRecord): Promise<Lesson>;
  delete(id: string): Promise<boolean>;
}
