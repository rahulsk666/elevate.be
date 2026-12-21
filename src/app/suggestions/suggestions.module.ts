import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { SuggestionsController } from './suggestions.controller';
import { SuggestionsRepository } from './suggestions.repository';
import { SuggestionsService } from './suggestions.service';

@Module({
  imports: [DatabaseModule, AiModule, ConfigModule.forFeature(geminiConfig)],
  controllers: [SuggestionsController],
  providers: [SuggestionsService, SuggestionsRepository],
})
export class SuggestionsModule {}
