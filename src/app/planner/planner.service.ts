import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { AiGenerationRepository } from 'src/app/ai/ai-generation.repository';
import { LLM_PROVIDER, type LlmProvider } from 'src/app/ai/llm-provider';
import type {
  PlannerConfirmResult,
  PlannerDraft,
} from 'src/app/ai/planner-draft';
import { parsePlannerDraft } from 'src/app/ai/planner-draft.validator';
import {
  PLANNER_PROMPT_VERSION,
  buildPlannerPrompt,
} from 'src/app/ai/planner.prompt';
import { CareerService } from 'src/app/career/career.service';
import { LearnerService } from 'src/app/learner/learner.service';
import geminiConfig from 'src/config/gemini.config';
import { ConfirmPlanDto } from './dto/confirm-plan.dto';
import { GeneratePlanDto } from './dto/generate-plan.dto';
import { PlannerPersistService } from './planner.persist';

@Injectable()
export class PlannerService {
  constructor(
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    private readonly learner: LearnerService,
    private readonly persist: PlannerPersistService,
    private readonly career: CareerService,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async generate(userId: string, dto: GeneratePlanDto) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const profile = await this.learner.getProfileOrNull(userId);
    const skills = await this.learner.getSkills(userId);
    const jobTarget = dto.jobTargetId
      ? await this.career.getTargetForOwner(userId, dto.jobTargetId)
      : null;
    const goal = dto.goal?.trim() || jobTarget?.title;
    if (!goal) {
      throw new BadRequestException('goal or jobTargetId is required');
    }
    const input = {
      goal,
      weeklyHours: dto.weeklyHours ?? profile?.weeklyHours ?? null,
      jobTargetId: dto.jobTargetId ?? null,
    };
    const generation = await this.generations.createPending({
      userId,
      kind: 'planner',
      promptVersion: PLANNER_PROMPT_VERSION,
      input,
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildPlannerPrompt({
          goal,
          weeklyHours: dto.weeklyHours,
          profile,
          skills,
          jobTarget,
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Planner generation failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const draft = parsePlannerDraft(raw);
      await this.generations.markSucceeded(generation.id, draft);
      return {
        generationId: generation.id,
        status: 'succeeded' as const,
        draft,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid planner JSON';
      await this.generations.markFailed(generation.id, message, raw);
      if (error instanceof UnprocessableEntityException) {
        throw error;
      }
      throw new UnprocessableEntityException('Invalid planner JSON');
    }
  }

  async confirm(
    userId: string,
    dto: ConfirmPlanDto,
  ): Promise<PlannerConfirmResult> {
    const generation = await this.generations.findByIdForOwner(
      dto.generationId,
      userId,
    );
    if (!generation) {
      throw new NotFoundException('Planner generation not found');
    }

    if (generation.status === 'confirmed') {
      const stored = generation.output as { courseId?: string } | null;
      if (!stored?.courseId) {
        throw new BadRequestException(
          'Confirmed generation is missing a course',
        );
      }
      const tree = await this.persist.findCourseTree(userId, stored.courseId);
      if (!tree) {
        throw new NotFoundException('Confirmed course not found');
      }
      return {
        generationId: generation.id,
        status: 'confirmed',
        courseId: tree.courseId,
        title: tree.title,
      };
    }

    if (generation.status !== 'succeeded') {
      throw new BadRequestException(
        'Only succeeded planner generations can be confirmed',
      );
    }

    const draft: PlannerDraft = parsePlannerDraft(dto.draft);
    if (await this.persist.courseTitleExists(userId, draft.course.title)) {
      throw new ConflictException('A course with this title already exists');
    }

    const tree = await this.persist.persistDraft(userId, draft);
    await this.generations.markConfirmed(generation.id, {
      ...draft,
      courseId: tree.courseId,
    });

    return {
      generationId: generation.id,
      status: 'confirmed',
      courseId: tree.courseId,
      title: tree.title,
    };
  }
}
