import { SuggestionsService } from './suggestions.service';

describe('SuggestionsService', () => {
  const courses = {
    findLibraryMatches: jest.fn(),
  };
  const llm = { generateJson: jest.fn() };
  const generations = {
    createPending: jest.fn(),
    markSucceeded: jest.fn(),
    markFailed: jest.fn(),
  };
  const config = { apiKey: 'test-key', model: 'gemini-2.5-flash-lite' };
  const service = new SuggestionsService(
    courses as never,
    llm,
    generations as never,
    config,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    generations.createPending.mockResolvedValue({ id: 'gen-s1' });
  });

  it('returns library matches before generated drafts', async () => {
    courses.findLibraryMatches.mockResolvedValue([
      { id: 'course-1', title: 'NestJS Basics' },
    ]);
    llm.generateJson.mockResolvedValue(
      JSON.stringify({
        drafts: [
          {
            title: 'NestJS Auth Deep Dive',
            description: 'Fill the auth gap',
          },
        ],
      }),
    );

    const result = await service.suggestCourses('user-1', {
      goal: 'Learn NestJS',
    });

    expect(result.libraryMatches[0].title).toBe('NestJS Basics');
    expect(result.generatedDrafts[0].title).toBe('NestJS Auth Deep Dive');
    expect(Object.keys(result)).toEqual([
      'libraryMatches',
      'generatedDrafts',
      'generationId',
    ]);
  });
});
