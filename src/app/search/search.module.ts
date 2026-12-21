import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from 'src/app/ai/ai.module';
import geminiConfig from 'src/config/gemini.config';
import { DatabaseModule } from 'src/database/database.module';
import { ChunkIndexerService } from './chunk-indexer.service';
import { SearchController } from './search.controller';
import { SearchRepository } from './search.repository';
import { SearchService } from './search.service';

@Module({
  imports: [DatabaseModule, AiModule, ConfigModule.forFeature(geminiConfig)],
  controllers: [SearchController],
  providers: [SearchService, SearchRepository, ChunkIndexerService],
  exports: [ChunkIndexerService, SearchRepository],
})
export class SearchModule {}
