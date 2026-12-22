import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './app/user/user.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './app/auth/auth.module';
import databaseConfig from './config/database.config';
import { CourseModule } from './app/course/course.module';
import { RoadmapModule } from './app/roadmap/roadmap.module';
import { LessonModule } from './app/lesson/lesson.module';
import { HealthModule } from './app/health/health.module';
import { LearnerModule } from './app/learner/learner.module';
import { PlannerModule } from './app/planner/planner.module';
import { SuggestionsModule } from './app/suggestions/suggestions.module';
import { CareerModule } from './app/career/career.module';
import { SearchModule } from './app/search/search.module';
import { TutorModule } from './app/tutor/tutor.module';
import { ProgressModule } from './app/progress/progress.module';
import { QuizModule } from './app/quiz/quiz.module';
import { EnrollmentModule } from './app/enrollment/enrollment.module';
import { AnalyticsModule } from './app/analytics/analytics.module';
import jwtConfig from './config/jwt.config';
import geminiConfig from './config/gemini.config';
import googleOauthConfig from './config/google-oauth.config';
import refreshJwtConfig from './config/refresh-jwt.config';
import githubOauthConfig from './config/github-oauth.config';
import mailConfig from './config/mail.config';
import { envValidationSchema } from './config/env.validation';
import { getEnvFilePaths, loadEnv } from './config/load-env';

loadEnv();

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [
        databaseConfig,
        googleOauthConfig,
        githubOauthConfig,
        mailConfig,
        jwtConfig,
        refreshJwtConfig,
        geminiConfig,
      ],
      isGlobal: true,
      envFilePath: getEnvFilePaths(),
      validationSchema: envValidationSchema,
      validationOptions: {
        libraryOptions: {
          abortEarly: false,
          allowUnknown: true,
        },
      },
    }),
    DatabaseModule,
    UserModule,
    AuthModule,
    CourseModule,
    RoadmapModule,
    LessonModule,
    HealthModule,
    LearnerModule,
    PlannerModule,
    SuggestionsModule,
    CareerModule,
    SearchModule,
    TutorModule,
    ProgressModule,
    QuizModule,
    EnrollmentModule,
    AnalyticsModule,
  ],
})
export class AppModule {}
