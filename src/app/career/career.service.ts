import {
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { AiGenerationRepository } from 'src/app/ai/ai-generation.repository';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import { LearnerService } from 'src/app/learner/learner.service';
import geminiConfig from 'src/config/gemini.config';
import {
  buildGapReport,
  mapExtractedSkills,
  type ExtractedSkill,
} from './career.mapper';
import { CAREER_PROMPT_VERSION, buildCareerPrompt } from './career.prompt';
import { CareerRepository } from './career.repository';
import { CreateJobTargetDto } from './dto/create-job-target.dto';

@Injectable()
export class CareerService {
  constructor(
    private readonly careerRepo: CareerRepository,
    private readonly learner: LearnerService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async createTarget(userId: string, dto: CreateJobTargetDto) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const target = await this.careerRepo.createTarget({
      userId,
      title: dto.title,
      jdText: dto.jdText,
    });
    const catalog = await this.learner.listSkills();
    const generation = await this.generations.createPending({
      userId,
      kind: 'career',
      promptVersion: CAREER_PROMPT_VERSION,
      input: { jobTargetId: target.id, title: dto.title, jdText: dto.jdText },
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildCareerPrompt({
          title: dto.title,
          jdText: dto.jdText,
          catalog,
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Career extraction failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const extracted = this.parseExtractedSkills(raw);
      const mapped = mapExtractedSkills(extracted, catalog);
      await this.careerRepo.replaceTargetSkills(target.id, mapped);
      const learnerSkills = await this.learner.getSkills(userId);
      const gapReport = buildGapReport(mapped, learnerSkills);
      await this.generations.markSucceeded(generation.id, {
        jobTargetId: target.id,
        skills: mapped,
        gapReport,
      });
      return {
        jobTargetId: target.id,
        title: target.title,
        generationId: generation.id,
        skills: mapped,
        gapReport,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid career JSON';
      await this.generations.markFailed(generation.id, message, raw);
      throw new UnprocessableEntityException('Invalid career JSON');
    }
  }

  async getTargetForOwner(userId: string, jobTargetId: string) {
    const target = await this.careerRepo.findTargetForOwner(
      jobTargetId,
      userId,
    );
    if (!target) {
      throw new NotFoundException('Job target not found');
    }
    const skills = await this.careerRepo.listTargetSkills(target.id);
    return { ...target, skills };
  }

  private parseExtractedSkills(raw: string): ExtractedSkill[] {
    const parsed = JSON.parse(raw) as { skills?: unknown };
    if (!Array.isArray(parsed.skills)) {
      throw new Error('skills missing');
    }
    return parsed.skills.map((item) => {
      if (!item || typeof item !== 'object') {
        throw new Error('invalid skill');
      }
      const skill = item as {
        slug?: unknown;
        name?: unknown;
        requirement?: unknown;
      };
      return {
        slug: typeof skill.slug === 'string' ? skill.slug : undefined,
        name: typeof skill.name === 'string' ? skill.name : undefined,
        requirement: skill.requirement === 'nice' ? 'nice' : 'must',
      };
    });
  }
}
