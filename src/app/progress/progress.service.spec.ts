import { NotFoundException } from '@nestjs/common';
import { ProgressService } from './progress.service';

describe('ProgressService', () => {
  const progressRepo = {
    findLessonProgress: jest.fn(),
    upsertLessonProgress: jest.fn(),
    listRoadmapLessonIds: jest.fn(),
    listCourseLessonIds: jest.fn(),
    rollupForLessons: jest.fn(),
  };
  const lessonService = { findReadableById: jest.fn() };
  const roadmapService = { findReadableById: jest.fn() };
  const courseAccess = { requireReadableCourse: jest.fn() };
  const service = new ProgressService(
    progressRepo as never,
    lessonService as never,
    roadmapService as never,
    courseAccess as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns not_started when no progress row exists', async () => {
    lessonService.findReadableById.mockResolvedValue({ id: 'lesson-1' });
    progressRepo.findLessonProgress.mockResolvedValue(null);

    await expect(
      service.getLessonProgress('lesson-1', 'user-1'),
    ).resolves.toEqual({
      userId: 'user-1',
      lessonId: 'lesson-1',
      status: 'not_started',
      updatedAt: null,
    });
  });

  it('hides progress for lessons the user cannot read', async () => {
    lessonService.findReadableById.mockRejectedValue(new NotFoundException());
    await expect(
      service.updateLessonProgress('lesson-1', 'user-1', {
        status: 'completed',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
