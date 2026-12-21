import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RoadmapService } from './roadmap.service';

describe('RoadmapService', () => {
  const roadmapRepo = {
    findById: jest.fn(),
    findAll: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const courseRoadmapRepo = { link: jest.fn() };
  const db = { runInTransaction: jest.fn() };
  const courseService = {
    findById: jest.fn().mockResolvedValue({ id: 'course-1' }),
  };
  const courseAccess = {
    requireReadableCourse: jest.fn(),
    requireReadableRoadmap: jest.fn(),
  };
  const service = new RoadmapService(
    roadmapRepo as never,
    courseRoadmapRepo as never,
    db as never,
    courseService as never,
    courseAccess as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('scopes list reads to the current user', async () => {
    roadmapRepo.findAll.mockResolvedValue([]);
    await service.findAll('user-1');
    expect(roadmapRepo.findAll).toHaveBeenCalledWith('user-1');
  });

  it('hides another user roadmap on get-by-id', async () => {
    roadmapRepo.findById.mockResolvedValue({
      id: 'roadmap-1',
      createdBy: 'user-2',
    });
    await expect(
      service.findById('roadmap-1', 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects deletes from non-owners', async () => {
    roadmapRepo.findById.mockResolvedValue({
      id: 'roadmap-1',
      createdBy: 'user-2',
    });
    await expect(service.delete('roadmap-1', 'user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
