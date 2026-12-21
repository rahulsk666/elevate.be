import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import geminiConfig from 'src/config/gemini.config';
import { ChunkIndexerService } from './chunk-indexer.service';
import { SearchQueryDto } from './dto/search-query.dto';
import { fuseHybridResults } from './hybrid-rank';
import { SearchRepository } from './search.repository';

@Injectable()
export class SearchService {
  constructor(
    private readonly searchRepo: SearchRepository,
    private readonly indexer: ChunkIndexerService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async search(userId: string, dto: SearchQueryDto) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const limit = dto.limit ?? 10;
    const [ftsHits, embedding] = await Promise.all([
      this.searchRepo.searchLessonsFts(userId, dto.query, limit),
      this.llm.embed(dto.query),
    ]);
    const vectorHits = await this.searchRepo.searchChunks(
      userId,
      embedding,
      limit,
    );

    return {
      results: fuseHybridResults(ftsHits, vectorHits, limit),
    };
  }

  reindex(userId: string) {
    return this.indexer.reindexOwner(userId);
  }
}
