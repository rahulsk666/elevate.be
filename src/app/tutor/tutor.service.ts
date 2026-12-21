import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { AiGenerationRepository } from 'src/app/ai/ai-generation.repository';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import { SearchRepository } from 'src/app/search/search.repository';
import geminiConfig from 'src/config/gemini.config';
import { AskTutorDto } from './dto/ask-tutor.dto';
import { TUTOR_PROMPT_VERSION, buildTutorPrompt } from './tutor.prompt';

type TutorCitation = {
  lessonId: string;
  title: string;
  snippet: string;
};

@Injectable()
export class TutorService {
  constructor(
    private readonly searchRepo: SearchRepository,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async ask(userId: string, dto: AskTutorDto) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const embedding = await this.llm.embed(dto.question);
    const vectorHits = await this.searchRepo.searchChunks(userId, embedding, 5);
    const ftsHits = await this.searchRepo.searchLessonsFts(
      userId,
      dto.question,
      5,
    );
    const sources = this.mergeSources(vectorHits, ftsHits);
    if (sources.length === 0) {
      throw new UnprocessableEntityException('No owned sources found');
    }

    const generation = await this.generations.createPending({
      userId,
      kind: 'tutor',
      promptVersion: TUTOR_PROMPT_VERSION,
      input: {
        question: dto.question,
        lessonIds: sources.map((s) => s.lessonId),
      },
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildTutorPrompt({ question: dto.question, sources }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Tutor generation failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const parsed = this.parseAnswer(raw, sources);
      await this.generations.markSucceeded(generation.id, parsed);
      return parsed;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid tutor JSON';
      await this.generations.markFailed(generation.id, message, raw);
      throw new UnprocessableEntityException('Invalid tutor JSON');
    }
  }

  private mergeSources(
    vectorHits: TutorCitation[],
    ftsHits: TutorCitation[],
  ): TutorCitation[] {
    const byLesson = new Map<string, TutorCitation>();
    for (const hit of [...vectorHits, ...ftsHits]) {
      if (!byLesson.has(hit.lessonId)) {
        byLesson.set(hit.lessonId, {
          lessonId: hit.lessonId,
          title: hit.title,
          snippet: hit.snippet,
        });
      }
    }
    return [...byLesson.values()];
  }

  private parseAnswer(raw: string, sources: TutorCitation[]) {
    const parsed = JSON.parse(raw) as { answer?: unknown };
    if (typeof parsed.answer !== 'string' || parsed.answer.trim() === '') {
      throw new Error('answer missing');
    }
    return {
      answer: parsed.answer.trim(),
      citations: sources,
    };
  }
}
