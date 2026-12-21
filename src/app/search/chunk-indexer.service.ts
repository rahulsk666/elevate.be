import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import geminiConfig from 'src/config/gemini.config';
import { SearchRepository } from './search.repository';
import { chunkContent } from './vector';

export type IndexableLesson = {
  id: string;
  createdBy: string;
  title: string;
  description?: string | null;
};

@Injectable()
export class ChunkIndexerService {
  constructor(
    private readonly searchRepo: SearchRepository,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async indexLesson(lesson: IndexableLesson): Promise<void> {
    const content = chunkContent(lesson.title, lesson.description);
    let embedding: number[] | null = null;
    if (this.config.apiKey) {
      try {
        embedding = await this.llm.embed(content);
      } catch {
        embedding = null;
      }
    }
    await this.searchRepo.upsertChunk({
      userId: lesson.createdBy,
      lessonId: lesson.id,
      content,
      embedding,
    });
  }

  async removeLesson(lessonId: string): Promise<void> {
    await this.searchRepo.deleteChunkForLesson(lessonId);
  }

  async reindexOwner(userId: string): Promise<{ indexed: number }> {
    const lessons = await this.searchRepo.listOwnerLessons(userId);
    for (const lesson of lessons) {
      await this.indexLesson(lesson);
    }
    return { indexed: lessons.length };
  }
}
