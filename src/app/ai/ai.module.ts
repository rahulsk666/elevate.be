import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { AiGenerationRepository } from './ai-generation.repository';
import { GeminiAdapter } from './gemini.adapter';
import { LLM_PROVIDER } from './llm-provider';

@Module({
  imports: [HttpModule, DatabaseModule, ConfigModule.forFeature(geminiConfig)],
  providers: [
    GeminiAdapter,
    AiGenerationRepository,
    { provide: LLM_PROVIDER, useExisting: GeminiAdapter },
  ],
  exports: [LLM_PROVIDER, AiGenerationRepository, GeminiAdapter],
})
export class AiModule {}
