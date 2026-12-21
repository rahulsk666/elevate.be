import { UnprocessableEntityException } from '@nestjs/common';
import { CareerService } from './career.service';

describe('CareerService', () => {
  const careerRepo = {
    createTarget: jest.fn(),
    replaceTargetSkills: jest.fn(),
    findTargetForOwner: jest.fn(),
    listTargetSkills: jest.fn(),
  };
  const learner = {
    listSkills: jest.fn(),
    getSkills: jest.fn(),
  };
  const llm = { generateJson: jest.fn() };
  const generations = {
    createPending: jest.fn(),
    markSucceeded: jest.fn(),
    markFailed: jest.fn(),
  };
  const config = { apiKey: 'test-key', model: 'gemini-2.5-flash-lite' };
  const service = new CareerService(
    careerRepo as never,
    learner as never,
    llm,
    generations as never,
    config,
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
});
