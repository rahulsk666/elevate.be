import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import { CareerModule } from 'src/app/career/career.module';
import { CourseModule } from 'src/app/course/course.module';
import { LearnerModule } from 'src/app/learner/learner.module';
import { LessonModule } from 'src/app/lesson/lesson.module';
import { RoadmapModule } from 'src/app/roadmap/roadmap.module';
import { SearchModule } from 'src/app/search/search.module';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { PlannerController } from './planner.controller';
import { PlannerPersistService } from './planner.persist';
import { PlannerService } from './planner.service';

@Module({
  imports: [
    DatabaseModule,
    AiModule,
    CareerModule,
    LearnerModule,
    CourseModule,
    RoadmapModule,
    LessonModule,
    SearchModule,
    ConfigModule.forFeature(geminiConfig),
  ],
  controllers: [PlannerController],
  providers: [PlannerService, PlannerPersistService],
})
export class PlannerModule {}
