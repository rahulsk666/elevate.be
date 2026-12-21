import { ChunkIndexerService } from './chunk-indexer.service';

describe('ChunkIndexerService', () => {
  const searchRepo = {
    upsertChunk: jest.fn(),
    deleteChunkForLesson: jest.fn(),
    listOwnerLessons: jest.fn(),
  };
  const llm = { embed: jest.fn(), generateJson: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stores a chunk without an embedding when the API key is missing', async () => {
    const indexer = new ChunkIndexerService(searchRepo as never, llm, {
      apiKey: '',
      model: 'gemini-2.5-flash-lite',
      embeddingModel: 'gemini-embedding-001',
    });

    await indexer.indexLesson({
      id: 'lesson-1',
      createdBy: 'user-1',
      title: 'Providers',
      description: 'Study Nest providers',
    });

    expect(llm.embed).not.toHaveBeenCalled();
    expect(searchRepo.upsertChunk).toHaveBeenCalledWith({
      userId: 'user-1',
      lessonId: 'lesson-1',
      content: 'Providers Study Nest providers',
      embedding: null,
    });
  });
});
