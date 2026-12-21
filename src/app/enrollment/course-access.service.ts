import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  COURSE_REPOSITORY,
  type CourseRepository,
} from 'src/app/course/repository/course.interface.repository';
import { EnrollmentRepository } from './enrollment.repository';

@Injectable()
export class CourseAccessService {
  constructor(
    @Inject(COURSE_REPOSITORY) private readonly courseRepo: CourseRepository,
    private readonly enrollmentRepo: EnrollmentRepository,
  ) {}

  async requireOwnedCourse(courseId: string, userId: string) {
    const course = await this.courseRepo.findById(courseId);
    if (!course || course.createdBy !== userId) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  async requireReadableCourse(courseId: string, userId: string) {
    const course = await this.courseRepo.findById(courseId);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    if (course.createdBy === userId) {
      return course;
    }
    if (
      course.status === 'published' &&
      (await this.enrollmentRepo.isEnrolled(userId, courseId))
    ) {
      return course;
    }
    throw new NotFoundException('Course not found');
  }

  async requireReadableRoadmap(roadmapId: string, userId: string) {
    const courseId =
      await this.enrollmentRepo.findCourseIdForRoadmap(roadmapId);
    if (!courseId) {
      throw new NotFoundException('Roadmap not found');
    }
    await this.requireReadableCourse(courseId, userId);
    return courseId;
  }

  async requireReadableLesson(lessonId: string, userId: string) {
    const courseId = await this.enrollmentRepo.findCourseIdForLesson(lessonId);
    if (!courseId) {
      throw new NotFoundException('Lesson not found');
    }
    await this.requireReadableCourse(courseId, userId);
    return courseId;
  }

  async requireOwnedRoadmapCourse(roadmapId: string, userId: string) {
    const courseId =
      await this.enrollmentRepo.findCourseIdForRoadmap(roadmapId);
    if (!courseId) {
      throw new NotFoundException('Roadmap not found');
    }
    await this.requireOwnedCourse(courseId, userId);
    return courseId;
  }

  assertOwner(createdBy: string, userId: string, message: string) {
    if (createdBy !== userId) {
      throw new ForbiddenException(message);
    }
  }
}
