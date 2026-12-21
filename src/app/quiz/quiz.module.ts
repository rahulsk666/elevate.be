import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import { LessonModule } from 'src/app/lesson/lesson.module';
import { RoadmapModule } from 'src/app/roadmap/roadmap.module';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { QuizController } from './quiz.controller';
import { QuizRepository } from './quiz.repository';
import { QuizService } from './quiz.service';

@Module({
  imports: [
    DatabaseModule,
    AiModule,
    LessonModule,
    RoadmapModule,
    ConfigModule.forFeature(geminiConfig),
  ],
  controllers: [QuizController],
  providers: [QuizService, QuizRepository],
  exports: [QuizService, QuizRepository],
})
export class QuizModule {}
