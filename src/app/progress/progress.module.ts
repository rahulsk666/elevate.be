import { Module } from '@nestjs/common';
import { CourseModule } from 'src/app/course/course.module';
import { LessonModule } from 'src/app/lesson/lesson.module';
import { RoadmapModule } from 'src/app/roadmap/roadmap.module';
import { DatabaseModule } from 'src/database/database.module';
import { ProgressController } from './progress.controller';
import { ProgressRepository } from './progress.repository';
import { ProgressService } from './progress.service';

@Module({
  imports: [DatabaseModule, CourseModule, RoadmapModule, LessonModule],
  controllers: [ProgressController],
  providers: [ProgressService, ProgressRepository],
  exports: [ProgressService, ProgressRepository],
})
export class ProgressModule {}
