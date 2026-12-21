import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CourseService } from './course.service';

describe('CourseService', () => {
  const courseRepo = {
    findById: jest.fn(),
    findAll: jest.fn(),
    findByTitle: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    create: jest.fn(),
  };
  const service = new CourseService(courseRepo as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('scopes list reads to the current user', async () => {
    courseRepo.findAll.mockResolvedValue([]);
    await service.findAll('user-1');
    expect(courseRepo.findAll).toHaveBeenCalledWith('user-1');
  });

  it('hides another user course on get-by-id', async () => {
    courseRepo.findById.mockResolvedValue({
      id: 'course-1',
      createdBy: 'user-2',
    });
    await expect(service.findById('course-1', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects updates from non-owners', async () => {
    courseRepo.findById.mockResolvedValue({
      id: 'course-1',
      createdBy: 'user-2',
    });
    await expect(
      service.update('course-1', { title: 'New' }, 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
