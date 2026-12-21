import {
  BadRequestException,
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
import { UserService } from 'src/app/user/user.service';
import geminiConfig from 'src/config/gemini.config';
import {
  buildGapReport,
  mapExtractedSkills,
  type ExtractedSkill,
} from './career.mapper';
import {
  CAREER_PROMPT_VERSION,
  RESUME_PROMPT_VERSION,
  buildCareerPrompt,
  buildResumePrompt,
} from './career.prompt';
import { CareerRepository } from './career.repository';
import { CreateJobTargetDto } from './dto/create-job-target.dto';
import { ParseResumeDto } from './dto/parse-resume.dto';
import { RESUME_PARSER, type ResumeParser } from './resume.parser';

@Injectable()
export class CareerService {
  constructor(
    private readonly careerRepo: CareerRepository,
    private readonly learner: LearnerService,
    private readonly users: UserService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
    @Inject(RESUME_PARSER) private readonly resumeParser: ResumeParser,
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

  async listTargets(userId: string) {
    return this.careerRepo.listTargets(userId);
  }

  async getTargetReport(userId: string, jobTargetId: string) {
    const target = await this.getTargetForOwner(userId, jobTargetId);
    const learnerSkills = await this.learner.getSkills(userId);
    return {
      jobTargetId: target.id,
      title: target.title,
      jdText: target.jdText,
      skills: target.skills,
      gapReport: buildGapReport(target.skills, learnerSkills),
    };
  }

  async parseResume(
    userId: string,
    file: { buffer: Buffer; mimetype: string } | undefined,
    dto: ParseResumeDto,
  ) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }
    if (!file?.buffer) {
      throw new BadRequestException('Resume PDF is required');
    }
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Resume must be a PDF');
    }

    if (dto.jobTargetId) {
      await this.getTargetForOwner(userId, dto.jobTargetId);
    }

    const text = await this.resumeParser.parsePdf(file.buffer);
    const catalog = await this.learner.listSkills();
    const generation = await this.generations.createPending({
      userId,
      kind: 'career',
      promptVersion: RESUME_PROMPT_VERSION,
      input: { source: 'resume', jobTargetId: dto.jobTargetId ?? null },
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildResumePrompt({
          resumeText: text,
          catalog,
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Resume extraction failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const extracted = this.parseResumeExtraction(raw);
      const skills = mapExtractedSkills(extracted.skills, catalog);
      await this.learner.upsertHaveSkills(
        userId,
        skills.map((skill) => skill.skillId),
      );
      if (extracted.bio) {
        const user = await this.users.findById(userId);
        if (user && !user.bio?.trim()) {
          await this.users.updateUser(userId, { bio: extracted.bio });
        }
      }
      await this.generations.markSucceeded(generation.id, {
        skills,
        bio: extracted.bio,
        currentRole: extracted.currentRole,
      });
      const learnerSkills = await this.learner.getSkills(userId);
      const gapReport = dto.jobTargetId
        ? buildGapReport(
            (await this.getTargetForOwner(userId, dto.jobTargetId)).skills,
            learnerSkills,
          )
        : [];
      return {
        generationId: generation.id,
        textPreview: text.slice(0, 500),
        bio: extracted.bio,
        currentRole: extracted.currentRole,
        skills,
        learnerSkills,
        gapReport,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      const message =
        error instanceof Error ? error.message : 'Invalid resume JSON';
      await this.generations.markFailed(generation.id, message, raw);
      throw new UnprocessableEntityException('Invalid resume JSON');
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
    return this.readExtractedSkills(parsed.skills);
  }

  private parseResumeExtraction(raw: string): {
    bio: string | null;
    currentRole: string | null;
    skills: ExtractedSkill[];
  } {
    const parsed = JSON.parse(raw) as {
      bio?: unknown;
      currentRole?: unknown;
      skills?: unknown;
    };
    const bio =
      typeof parsed.bio === 'string' ? parsed.bio.trim().slice(0, 1000) : '';
    const currentRole =
      typeof parsed.currentRole === 'string'
        ? parsed.currentRole.trim().slice(0, 120)
        : '';
    return {
      bio: bio || null,
      currentRole: currentRole || null,
      skills: this.readExtractedSkills(parsed.skills),
    };
  }

  private readExtractedSkills(value: unknown): ExtractedSkill[] {
    if (!Array.isArray(value)) {
      throw new Error('skills missing');
    }
    return value.map((item) => {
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
