import { UnprocessableEntityException } from '@nestjs/common';
import { QuizService } from './quiz.service';

describe('QuizService', () => {
  const quizRepo = {
    createQuiz: jest.fn(),
    insertQuestions: jest.fn(),
    findQuiz: jest.fn(),
    listQuestions: jest.fn(),
    listQuizzesForOwner: jest.fn(),
    createAttempt: jest.fn(),
    listAttempts: jest.fn(),
    listRoadmapLessonContent: jest.fn(),
  };
  const lessonService = { findReadableById: jest.fn() };
  const roadmapService = { findReadableById: jest.fn() };
  const llm = { generateJson: jest.fn() };
  const generations = {
    createPending: jest.fn().mockResolvedValue({ id: 'gen-1' }),
    markFailed: jest.fn(),
    markSucceeded: jest.fn(),
  };
  const service = new QuizService(
    quizRepo as never,
    lessonService as never,
    roadmapService as never,
    llm as never,
    generations as never,
    { apiKey: 'test' } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects quiz generation when lesson content is too short', async () => {
    lessonService.findReadableById.mockResolvedValue({
      id: 'lesson-1',
      title: 'Hi',
      description: '',
    });
    await expect(
      service.generate('user-1', { lessonId: 'lesson-1' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
