import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LessonService } from './lesson.service';

describe('LessonService', () => {
  const lessonRepo = {
    findById: jest.fn(),
    findAll: jest.fn(),
    findByTitle: jest.fn(),
    findByRoadmap: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const roadmapLessonRepo = { link: jest.fn() };
  const db = {
    runInTransaction: jest.fn((fn: (client: unknown) => unknown) =>
      Promise.resolve(fn({})),
    ),
  };
  const indexer = {
    indexLesson: jest.fn(),
    removeLesson: jest.fn(),
  };
  const roadmapService = {
    findById: jest.fn().mockResolvedValue({ id: 'roadmap-1' }),
  };
  const courseAccess = {
    requireReadableLesson: jest.fn(),
    requireReadableRoadmap: jest.fn(),
  };

  const service = new LessonService(
    lessonRepo,
    roadmapLessonRepo as never,
    db as never,
    indexer as never,
    roadmapService as never,
    courseAccess as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the lesson when it belongs to the current user', async () => {
    const lesson = { id: 'lesson-1', createdBy: 'user-1', title: 'Notes' };
    lessonRepo.findById.mockResolvedValue(lesson);

    await expect(service.findById('lesson-1', 'user-1')).resolves.toEqual(
      lesson,
    );
  });

  it('throws when the lesson is missing', async () => {
    lessonRepo.findById.mockResolvedValue(null);

    await expect(service.findById('missing', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('hides lessons owned by another user', async () => {
    lessonRepo.findById.mockResolvedValue({
      id: 'lesson-1',
      createdBy: 'user-2',
    });

    await expect(service.findById('lesson-1', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lists only the current user lessons', async () => {
    lessonRepo.findAll.mockResolvedValue([]);
    await service.findAll('user-1');
    expect(lessonRepo.findAll).toHaveBeenCalledWith('user-1');
  });

  it('allows note lessons without a url', async () => {
    lessonRepo.create.mockResolvedValue({ id: 'lesson-1' });
    await service.create(
      {
        title: 'My notes',
        lessonType: 'note',
        roadmap_id: '550e8400-e29b-41d4-a716-446655440000',
      },
      'user-1',
    );
    expect(lessonRepo.create).toHaveBeenCalled();
  });

  it('rejects video lessons with a non-YouTube URL', async () => {
    await expect(
      service.create(
        {
          title: 'Watch',
          lessonType: 'video',
          url: 'https://example.com/video',
          roadmap_id: '550e8400-e29b-41d4-a716-446655440000',
        },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
