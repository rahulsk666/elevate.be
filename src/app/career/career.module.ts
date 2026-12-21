import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import { LearnerModule } from 'src/app/learner/learner.module';
import { UserModule } from 'src/app/user/user.module';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { CareerController } from './career.controller';
import { CareerRepository } from './career.repository';
import { CareerService } from './career.service';
import { PdfResumeParser, RESUME_PARSER } from './resume.parser';

@Module({
  imports: [
    DatabaseModule,
    AiModule,
    LearnerModule,
    UserModule,
    ConfigModule.forFeature(geminiConfig),
  ],
  controllers: [CareerController],
  providers: [
    CareerService,
    CareerRepository,
    PdfResumeParser,
    { provide: RESUME_PARSER, useExisting: PdfResumeParser },
  ],
  exports: [CareerService],
})
export class CareerModule {}
