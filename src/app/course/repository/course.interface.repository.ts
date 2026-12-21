import { PoolClient } from 'pg';
import { Course } from '../entities/course.entity';
import { CreateCourseRecord } from '../types/create-course-record.types';
import { UpdateCourseRecord } from '../types/update-course-record.types';

export const COURSE_REPOSITORY = 'COURSE_REPOSITORY';

export interface CourseRepository {
  create(course: CreateCourseRecord, client?: PoolClient): Promise<Course>;
  findAll(userId: string): Promise<Course[]>;
  findByCondition(condition: Record<string, any>): Promise<Course[]>;
  findByTitle(title: string, userId: string): Promise<Course[]>;
  findById(id: string): Promise<Course | null>;
  update(id: string, course: UpdateCourseRecord): Promise<Course>;
  delete(id: string): Promise<boolean>;
}
