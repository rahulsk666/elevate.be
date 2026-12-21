import { UnprocessableEntityException } from '@nestjs/common';
import { CareerService } from './career.service';

describe('CareerService', () => {
  const careerRepo = {
    createTarget: jest.fn(),
    replaceTargetSkills: jest.fn(),
    findTargetForOwner: jest.fn(),
    listTargetSkills: jest.fn(),
    listTargets: jest.fn(),
  };
  const resumeParser = { parsePdf: jest.fn() };
  const learner = {
    listSkills: jest.fn(),
    getSkills: jest.fn(),
    upsertHaveSkills: jest.fn(),
  };
  const users = {
    findById: jest.fn(),
    updateUser: jest.fn(),
  };
  const llm = { generateJson: jest.fn() };
  const generations = {
    createPending: jest.fn(),
    markSucceeded: jest.fn(),
    markFailed: jest.fn(),
  };
  const config = { apiKey: 'test-key', model: 'gemini-3.5-flash-lite' };
  const service = new CareerService(
    careerRepo as never,
    learner as never,
    users as never,
    llm,
    generations as never,
    config,
    resumeParser,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    careerRepo.createTarget.mockResolvedValue({
      id: 'job-1',
      userId: 'user-1',
      title: 'Backend Engineer',
      jdText: 'Need NestJS',
    });
    learner.listSkills.mockResolvedValue([
      {
        id: 'skill-nest',
        slug: 'nestjs',
        name: 'NestJS',
        category: 'framework',
      },
      {
        id: 'skill-ts',
        slug: 'typescript',
        name: 'TypeScript',
        category: 'language',
      },
    ]);
    learner.getSkills.mockResolvedValue([
      { skillId: 'skill-nest', proficiency: 'have' },
    ]);
    generations.createPending.mockResolvedValue({ id: 'gen-c1' });
    users.findById.mockResolvedValue({ id: 'user-1', bio: null });
    users.updateUser.mockResolvedValue({ id: 'user-1' });
  });

  it('maps extracted JD skills onto the catalog and returns a gap report', async () => {
    llm.generateJson.mockResolvedValue(
      JSON.stringify({
        skills: [
          { slug: 'nestjs', requirement: 'must' },
          { name: 'TypeScript', requirement: 'must' },
          { name: 'Unknown Skill', requirement: 'nice' },
        ],
      }),
    );

    const result = await service.createTarget('user-1', {
      title: 'Backend Engineer',
      jdText: 'Need NestJS',
    });

    expect(result.skills.map((skill) => skill.slug)).toEqual([
      'nestjs',
      'typescript',
    ]);
    expect(result.gapReport).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slug: 'nestjs', proficiency: 'have' }),
        expect.objectContaining({ slug: 'typescript', proficiency: 'missing' }),
      ]),
    );
    expect(careerRepo.replaceTargetSkills).toHaveBeenCalled();
  });

  it('stores invalid career JSON as failed', async () => {
    llm.generateJson.mockResolvedValue('{"nope":true}');

    await expect(
      service.createTarget('user-1', { title: 'Backend Engineer' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(generations.markFailed).toHaveBeenCalled();
    expect(careerRepo.replaceTargetSkills).not.toHaveBeenCalled();
  });

  it('parses a resume, writes learner skills, and recomputes the gap', async () => {
    resumeParser.parsePdf.mockResolvedValue(
      'Experienced with NestJS and TypeScript',
    );
    llm.generateJson.mockResolvedValue(
      JSON.stringify({
        bio: 'Backend engineer focused on NestJS APIs.',
        currentRole: 'Backend Engineer',
        skills: [
          { slug: 'nestjs', requirement: 'must' },
          { slug: 'typescript', requirement: 'must' },
        ],
      }),
    );
    careerRepo.findTargetForOwner.mockResolvedValue({
      id: 'job-1',
      userId: 'user-1',
      title: 'Backend Engineer',
      jdText: 'Need NestJS',
    });
    careerRepo.listTargetSkills.mockResolvedValue([
      {
        skillId: 'skill-nest',
        slug: 'nestjs',
        name: 'NestJS',
        requirement: 'must',
      },
      {
        skillId: 'skill-ts',
        slug: 'typescript',
        name: 'TypeScript',
        requirement: 'must',
      },
    ]);
    learner.getSkills.mockResolvedValueOnce([
      { skillId: 'skill-nest', proficiency: 'have' },
      { skillId: 'skill-ts', proficiency: 'have' },
    ]);

    const result = await service.parseResume(
      'user-1',
      { buffer: Buffer.from('%PDF'), mimetype: 'application/pdf' },
      { jobTargetId: 'job-1' },
    );

    expect(learner.upsertHaveSkills).toHaveBeenCalledWith('user-1', [
      'skill-nest',
      'skill-ts',
    ]);
    expect(users.updateUser).toHaveBeenCalledWith('user-1', {
      bio: 'Backend engineer focused on NestJS APIs.',
    });
    expect(result.bio).toBe('Backend engineer focused on NestJS APIs.');
    expect(result.currentRole).toBe('Backend Engineer');
    expect(result.skills.map((skill) => skill.slug)).toEqual([
      'nestjs',
      'typescript',
    ]);
    expect(
      result.gapReport.map((skill) => ({
        slug: skill.slug,
        proficiency: skill.proficiency,
      })),
    ).toEqual([
      { slug: 'nestjs', proficiency: 'have' },
      { slug: 'typescript', proficiency: 'have' },
    ]);
  });
});
