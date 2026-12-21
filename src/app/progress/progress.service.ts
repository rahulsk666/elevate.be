import { Injectable } from '@nestjs/common';
import { CourseAccessService } from 'src/app/enrollment/course-access.service';
import { LessonService } from 'src/app/lesson/lesson.service';
import { RoadmapService } from 'src/app/roadmap/roadmap.service';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { ProgressRepository } from './progress.repository';

@Injectable()
export class ProgressService {
  constructor(
    private readonly progressRepo: ProgressRepository,
    private readonly lessonService: LessonService,
    private readonly roadmapService: RoadmapService,
    private readonly courseAccess: CourseAccessService,
  ) {}

  async getLessonProgress(lessonId: string, userId: string) {
    await this.lessonService.findReadableById(lessonId, userId);
    const existing = await this.progressRepo.findLessonProgress(
      userId,
      lessonId,
    );
    return (
      existing ?? {
        userId,
        lessonId,
        status: 'not_started' as const,
        updatedAt: null,
      }
    );
  }

  async updateLessonProgress(
    lessonId: string,
    userId: string,
    dto: UpdateProgressDto,
  ) {
    await this.lessonService.findReadableById(lessonId, userId);
    return this.progressRepo.upsertLessonProgress(userId, lessonId, dto.status);
  }

  async getRoadmapProgress(roadmapId: string, userId: string) {
    await this.roadmapService.findReadableById(roadmapId, userId);
    const lessonIds = await this.progressRepo.listRoadmapLessonIds(roadmapId);
    const rollup = await this.progressRepo.rollupForLessons(userId, lessonIds);
    return { roadmapId, ...rollup };
  }

  async getCourseProgress(courseId: string, userId: string) {
    await this.courseAccess.requireReadableCourse(courseId, userId);
    const lessonIds = await this.progressRepo.listCourseLessonIds(courseId);
    const rollup = await this.progressRepo.rollupForLessons(userId, lessonIds);
    return { courseId, ...rollup };
  }
}
