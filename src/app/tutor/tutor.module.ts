import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import { SearchModule } from 'src/app/search/search.module';
import geminiConfig from 'src/config/gemini.config';
import { TutorController } from './tutor.controller';
import { TutorService } from './tutor.service';

@Module({
  imports: [AiModule, SearchModule, ConfigModule.forFeature(geminiConfig)],
  controllers: [TutorController],
  providers: [TutorService],
})
export class TutorModule {}
