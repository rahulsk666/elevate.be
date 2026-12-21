import { UnprocessableEntityException } from '@nestjs/common';
import { TutorService } from './tutor.service';

describe('TutorService', () => {
  const searchRepo = {
    searchChunks: jest.fn(),
    searchLessonsFts: jest.fn(),
  };
  const llm = {
    generateJson: jest.fn(),
    embed: jest.fn(),
  };
  const generations = {
    createPending: jest.fn(),
    markSucceeded: jest.fn(),
    markFailed: jest.fn(),
  };
  const config = {
    apiKey: 'test-key',
    model: 'gemini-2.5-flash-lite',
    embeddingModel: 'gemini-embedding-001',
  };
  const service = new TutorService(
    searchRepo as never,
    llm,
    generations as never,
    config,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    llm.embed.mockResolvedValue(Array(768).fill(0.01));
  });

  it('rejects tutor answers when retrieval returns no owned sources', async () => {
    searchRepo.searchChunks.mockResolvedValue([]);
    searchRepo.searchLessonsFts.mockResolvedValue([]);

    await expect(
      service.ask('user-1', { question: 'What is a provider?' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(llm.generateJson).not.toHaveBeenCalled();
    expect(generations.createPending).not.toHaveBeenCalled();
  });

  it('returns a cited answer from owned sources', async () => {
    searchRepo.searchChunks.mockResolvedValue([
      {
        lessonId: 'lesson-1',
        title: 'Providers',
        snippet: 'Study Nest providers',
      },
    ]);
    searchRepo.searchLessonsFts.mockResolvedValue([]);
    generations.createPending.mockResolvedValue({ id: 'gen-t1' });
    llm.generateJson.mockResolvedValue(
      JSON.stringify({ answer: 'Providers wire dependencies.' }),
    );

    await expect(
      service.ask('user-1', { question: 'What is a provider?' }),
    ).resolves.toEqual({
      answer: 'Providers wire dependencies.',
      citations: [
        {
          lessonId: 'lesson-1',
          title: 'Providers',
          snippet: 'Study Nest providers',
        },
      ],
    });
  });
});
