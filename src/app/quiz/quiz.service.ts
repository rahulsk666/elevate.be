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
import { LessonService } from 'src/app/lesson/lesson.service';
import { RoadmapService } from 'src/app/roadmap/roadmap.service';
import geminiConfig from 'src/config/gemini.config';
import { GenerateQuizDto } from './dto/generate-quiz.dto';
import { SubmitQuizAttemptDto } from './dto/submit-quiz-attempt.dto';
import { QUIZ_PROMPT_VERSION, buildQuizPrompt } from './quiz.prompt';
import { QuizRepository } from './quiz.repository';

type GeneratedQuestion = {
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation?: string;
};

@Injectable()
export class QuizService {
  constructor(
    private readonly quizRepo: QuizRepository,
    private readonly lessonService: LessonService,
    private readonly roadmapService: RoadmapService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    private readonly generations: AiGenerationRepository,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async generate(userId: string, dto: GenerateQuizDto) {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }
    if (!dto.lessonId && !dto.roadmapId) {
      throw new BadRequestException('lessonId or roadmapId is required');
    }

    const source = dto.lessonId
      ? await this.lessonSource(dto.lessonId, userId)
      : await this.roadmapSource(dto.roadmapId as string, userId);

    if (source.content.trim().length < 20) {
      throw new UnprocessableEntityException(
        'Lesson content is too short to generate a quiz',
      );
    }

    const generation = await this.generations.createPending({
      userId,
      kind: 'quiz',
      promptVersion: QUIZ_PROMPT_VERSION,
      input: { lessonId: dto.lessonId, roadmapId: dto.roadmapId },
    });

    let raw: string;
    try {
      raw = await this.llm.generateJson(
        buildQuizPrompt({ title: source.title, content: source.content }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Quiz generation failed';
      await this.generations.markFailed(generation.id, message);
      throw error;
    }

    try {
      const questions = this.parseQuestions(raw);
      const quiz = await this.quizRepo.createQuiz({
        userId,
        lessonId: dto.lessonId ?? null,
        roadmapId: dto.lessonId ? null : dto.roadmapId,
        title: source.title,
      });
      await this.quizRepo.insertQuestions(quiz.id, questions);
      await this.generations.markSucceeded(generation.id, {
        quizId: quiz.id,
        questionCount: questions.length,
      });
      return this.getQuizForTake(quiz.id, userId);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Invalid quiz JSON';
      await this.generations.markFailed(generation.id, message, raw);
      throw new UnprocessableEntityException('Invalid quiz JSON');
    }
  }

  async list(userId: string, lessonId?: string) {
    return this.quizRepo.listQuizzesForOwner(userId, lessonId);
  }

  async getQuizForTake(quizId: string, userId: string) {
    const quiz = await this.requireOwnedQuiz(quizId, userId);
    const questions = await this.quizRepo.listQuestions(quizId);
    return {
      ...quiz,
      questions: questions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        choices: question.choices,
        questionOrder: question.questionOrder,
      })),
    };
  }

  async submitAttempt(
    quizId: string,
    userId: string,
    dto: SubmitQuizAttemptDto,
  ) {
    await this.requireOwnedQuiz(quizId, userId);
    const questions = await this.quizRepo.listQuestions(quizId);
    if (dto.answers.length !== questions.length) {
      throw new BadRequestException(
        'Answers must include one choice for every question',
      );
    }

    const results = questions.map((question, index) => {
      const selected = dto.answers[index];
      return {
        questionId: question.id,
        selected,
        correctIndex: question.correctIndex,
        correct: selected === question.correctIndex,
        explanation: question.explanation,
      };
    });
    const score = results.filter((item) => item.correct).length;
    const attempt = await this.quizRepo.createAttempt({
      quizId,
      userId,
      answers: dto.answers,
      score,
      total: questions.length,
    });
    return { ...attempt, results };
  }

  async listAttempts(quizId: string, userId: string) {
    await this.requireOwnedQuiz(quizId, userId);
    return this.quizRepo.listAttempts(quizId, userId);
  }

  private async requireOwnedQuiz(quizId: string, userId: string) {
    const quiz = await this.quizRepo.findQuiz(quizId);
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    if (quiz.userId === userId) {
      return quiz;
    }
    if (quiz.lessonId) {
      await this.lessonService.findReadableById(quiz.lessonId, userId);
      return quiz;
    }
    if (quiz.roadmapId) {
      await this.roadmapService.findReadableById(quiz.roadmapId, userId);
      return quiz;
    }
    throw new NotFoundException('Quiz not found');
  }

  private async lessonSource(lessonId: string, userId: string) {
    const lesson = await this.lessonService.findReadableById(lessonId, userId);
    return {
      title: lesson.title,
      content: `${lesson.title} ${lesson.description ?? ''}`.trim(),
    };
  }

  private async roadmapSource(roadmapId: string, userId: string) {
    const roadmap = await this.roadmapService.findReadableById(
      roadmapId,
      userId,
    );
    const lessons = await this.quizRepo.listRoadmapLessonContent(roadmapId);
    return {
      title: roadmap.title,
      content: lessons
        .map((lesson) => `${lesson.title} ${lesson.description ?? ''}`.trim())
        .join('\n'),
    };
  }

  private parseQuestions(raw: string): GeneratedQuestion[] {
    const parsed = JSON.parse(raw) as { questions?: unknown };
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      throw new Error('questions missing');
    }
    return parsed.questions.map((item) => {
      if (!item || typeof item !== 'object') {
        throw new Error('invalid question');
      }
      const question = item as {
        prompt?: unknown;
        choices?: unknown;
        correctIndex?: unknown;
        explanation?: unknown;
      };
      if (
        typeof question.prompt !== 'string' ||
        !Array.isArray(question.choices) ||
        question.choices.length < 2 ||
        typeof question.correctIndex !== 'number'
      ) {
        throw new Error('invalid question');
      }
      const choices = question.choices.map((choice) => {
        if (typeof choice !== 'string') {
          throw new Error('invalid choice');
        }
        return choice;
      });
      if (
        question.correctIndex < 0 ||
        question.correctIndex >= choices.length
      ) {
        throw new Error('invalid correctIndex');
      }
      return {
        prompt: question.prompt,
        choices,
        correctIndex: question.correctIndex,
        explanation:
          typeof question.explanation === 'string'
            ? question.explanation
            : undefined,
      };
    });
  }
}
