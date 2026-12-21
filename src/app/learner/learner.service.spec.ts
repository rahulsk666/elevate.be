import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LearnerService } from './learner.service';

describe('LearnerService', () => {
  const db = {
    runQuery: jest.fn(),
    runInTransaction: jest.fn(
      async (fn: (client: unknown) => Promise<unknown>) => fn({}),
    ),
  };
  const service = new LearnerService(db as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the current user profile', async () => {
    const profile = { id: 'profile-1', userId: 'user-1', headline: 'Backend' };
    db.runQuery.mockResolvedValue({ rows: [profile] });

    await expect(service.getProfile('user-1')).resolves.toEqual(profile);
    expect(db.runQuery).toHaveBeenCalledWith(expect.any(String), ['user-1']);
  });

  it('throws when the current user has no profile', async () => {
    db.runQuery.mockResolvedValue({ rows: [] });
    await expect(service.getProfile('user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a new catalog skill from a custom name', async () => {
    const skill = {
      id: 'skill-react',
      slug: 'react',
      name: 'React',
      category: null,
    };
    db.runQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [skill] });

    await expect(service.createSkill({ name: ' React ' })).resolves.toEqual(
      skill,
    );
    expect(db.runQuery).toHaveBeenCalledTimes(2);
  });

  it('returns an existing skill instead of creating a duplicate', async () => {
    const skill = {
      id: 'skill-react',
      slug: 'react',
      name: 'React',
      category: null,
    };
    db.runQuery.mockResolvedValueOnce({ rows: [skill] });

    await expect(service.createSkill({ name: ' React ' })).resolves.toEqual(
      skill,
    );
    expect(db.runQuery).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown skill ids', async () => {
    db.runQuery.mockResolvedValue({ rows: [] });
    await expect(
      service.replaceSkills('user-1', {
        skills: [
          {
            skillId: '550e8400-e29b-41d4-a716-446655440000',
            proficiency: 'have',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
