import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CourseService } from 'src/app/course/course.service';
import { CourseAccessService } from './course-access.service';
import { EnrollmentRepository } from './enrollment.repository';

@Injectable()
export class EnrollmentService {
  constructor(
    private readonly enrollmentRepo: EnrollmentRepository,
    private readonly courseAccess: CourseAccessService,
    private readonly courseService: CourseService,
  ) {}

  listCatalog() {
    return this.enrollmentRepo.listCatalog();
  }

  async getCatalogCourse(courseId: string) {
    const course = await this.courseService.findPublished(courseId);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  listEnrolled(userId: string) {
    return this.enrollmentRepo.listEnrolledCourses(userId);
  }

  async enroll(courseId: string, userId: string) {
    const course = await this.courseService.findPublished(courseId);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    if (course.createdBy === userId) {
      throw new BadRequestException('You already own this course');
    }
    await this.enrollmentRepo.enroll(userId, courseId);
    return { courseId, enrolled: true };
  }

  async unenroll(courseId: string, userId: string) {
    await this.enrollmentRepo.unenroll(userId, courseId);
    return { courseId, enrolled: false };
  }

  async publish(courseId: string, userId: string) {
    await this.courseAccess.requireOwnedCourse(courseId, userId);
    return this.courseService.update(courseId, { status: 'published' }, userId);
  }

  async unpublish(courseId: string, userId: string) {
    await this.courseAccess.requireOwnedCourse(courseId, userId);
    return this.courseService.update(courseId, { status: 'draft' }, userId);
  }
}
