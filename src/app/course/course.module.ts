import { Module } from '@nestjs/common';
import { CourseAccessService } from 'src/app/enrollment/course-access.service';
import { EnrollmentRepository } from 'src/app/enrollment/enrollment.repository';
import { CourseService } from './course.service';
import { CourseController } from './course.controller';
import { CoursePgRepository } from './repository/course.repository';
import { COURSE_REPOSITORY } from './repository/course.interface.repository';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [CourseController],
  providers: [
    CourseService,
    EnrollmentRepository,
    CourseAccessService,
    { provide: COURSE_REPOSITORY, useClass: CoursePgRepository },
  ],
  exports: [
    COURSE_REPOSITORY,
    CourseService,
    EnrollmentRepository,
    CourseAccessService,
  ],
})
export class CourseModule {}
