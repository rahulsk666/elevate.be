import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { AiGenerationRepository } from 'src/app/ai/ai-generation.repository';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import geminiConfig from 'src/config/gemini.config';
import { SuggestCoursesDto } from './dto/suggest-courses.dto';
import {
  SUGGESTION_PROMPT_VERSION,
  buildSuggestionPrompt,
} from './suggestions.prompt';
import { SuggestionsRepository } from './suggestions.repository';

type GeneratedDraft = { title: string; description?: string };

@Injectable()
export class SuggestionsService {
  constructor(
    private readonly courses: SuggestionsRepository,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async suggestCourses(userId: string, dto: SuggestCoursesDto) {
    const libraryMatches = await this.courses.findLibraryMatches(
      userId,
      dto.goal,
    );

    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const generation = await this.generations.createPending({
      userId,
      kind: 'suggestion',
      promptVersion: SUGGESTION_PROMPT_VERSION,
      input: { goal: dto.goal, weeklyHours: dto.weeklyHours ?? null },
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildSuggestionPrompt({
          goal: dto.goal,
          weeklyHours: dto.weeklyHours,
          libraryTitles: libraryMatches.map((course) => course.title),
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Suggestion generation failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const generatedDrafts = this.parseDrafts(raw, libraryMatches);
      await this.generations.markSucceeded(generation.id, {
        libraryMatchIds: libraryMatches.map((course) => course.id),
        generatedDrafts,
      });
      return {
        libraryMatches,
        generatedDrafts,
        generationId: generation.id,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid suggestion JSON';
      await this.generations.markFailed(generation.id, message, raw);
      throw new UnprocessableEntityException('Invalid suggestion JSON');
    }
  }

  private parseDrafts(
    raw: string,
    libraryMatches: Array<{ title: string }>,
  ): GeneratedDraft[] {
    const parsed = JSON.parse(raw) as { drafts?: unknown };
    if (!Array.isArray(parsed.drafts)) {
      throw new Error('drafts missing');
    }
    const existing = new Set(
      libraryMatches.map((course) => course.title.trim().toLowerCase()),
    );
    return parsed.drafts
      .map((item) => {
        if (!item || typeof item !== 'object') {
          throw new Error('invalid draft');
        }
        const draft = item as { title?: unknown; description?: unknown };
        if (typeof draft.title !== 'string' || draft.title.trim() === '') {
          throw new Error('invalid draft title');
        }
        return {
          title: draft.title.trim(),
          description:
            typeof draft.description === 'string'
              ? draft.description
              : undefined,
        };
      })
      .filter((draft) => !existing.has(draft.title.toLowerCase()));
  }
}
