import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PlannerService } from './planner.service';

const draft = {
  course: { title: 'NestJS Foundations', description: 'Learn NestJS' },
  roadmaps: [
    {
      title: 'Week 1',
      lessons: [
        {
          title: 'Modules',
          lessonType: 'note' as const,
          description: 'Read the docs',
        },
      ],
    },
  ],
};

describe('PlannerService', () => {
  const llm = { generateJson: jest.fn() };
  const generations = {
    createPending: jest.fn(),
    markSucceeded: jest.fn(),
    markFailed: jest.fn(),
    findByIdForOwner: jest.fn(),
    markConfirmed: jest.fn(),
  };
  const learner = {
    getProfileOrNull: jest.fn(),
    getSkills: jest.fn(),
  };
  const persist = {
    persistDraft: jest.fn(),
    findCourseTree: jest.fn(),
    courseTitleExists: jest.fn(),
  };
  const career = {
    getTargetForOwner: jest.fn(),
  };
  const config = { apiKey: 'test-key', model: 'gemini-2.5-flash-lite' };

  const service = new PlannerService(
    llm,
    generations as never,
    learner as never,
    persist as never,
    career as never,
    config,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    learner.getProfileOrNull.mockResolvedValue(null);
    learner.getSkills.mockResolvedValue([]);
    generations.createPending.mockResolvedValue({ id: 'gen-1' });
    persist.courseTitleExists.mockResolvedValue(false);
  });

  it('fails clearly when the Gemini API key is missing', async () => {
    const missingKey = new PlannerService(
      llm,
      generations as never,
      learner as never,
      persist as never,
      career as never,
      { apiKey: '', model: 'gemini-2.5-flash-lite' },
    );

    await expect(
      missingKey.generate('user-1', { goal: 'Learn NestJS' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(llm.generateJson).not.toHaveBeenCalled();
  });

  it('stores invalid model JSON as failed and does not persist a course', async () => {
    llm.generateJson.mockResolvedValue('{"course":{}}');

    await expect(
      service.generate('user-1', { goal: 'Learn NestJS' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    expect(generations.markFailed).toHaveBeenCalled();
    expect(persist.persistDraft).not.toHaveBeenCalled();
  });

  it('returns a preview draft without writing course rows', async () => {
    llm.generateJson.mockResolvedValue(JSON.stringify(draft));
    generations.markSucceeded.mockResolvedValue({
      id: 'gen-1',
      status: 'succeeded',
      output: draft,
    });

    await expect(
      service.generate('user-1', { goal: 'Learn NestJS' }),
    ).resolves.toEqual({
      generationId: 'gen-1',
      status: 'succeeded',
      draft,
    });
    expect(persist.persistDraft).not.toHaveBeenCalled();
  });

  it('confirms a succeeded generation for the owner', async () => {
    generations.findByIdForOwner.mockResolvedValue({
      id: 'gen-1',
      userId: 'user-1',
      status: 'succeeded',
      output: draft,
    });
    persist.persistDraft.mockResolvedValue({
      courseId: 'course-1',
      title: draft.course.title,
    });

    await expect(
      service.confirm('user-1', { generationId: 'gen-1', draft }),
    ).resolves.toEqual({
      generationId: 'gen-1',
      status: 'confirmed',
      courseId: 'course-1',
      title: draft.course.title,
    });
    expect(persist.persistDraft).toHaveBeenCalled();
    expect(generations.markConfirmed).toHaveBeenCalled();
  });

  it('returns the existing tree when confirm is repeated', async () => {
    generations.findByIdForOwner.mockResolvedValue({
      id: 'gen-1',
      userId: 'user-1',
      status: 'confirmed',
      output: { ...draft, courseId: 'course-1' },
    });
    persist.findCourseTree.mockResolvedValue({
      courseId: 'course-1',
      title: draft.course.title,
    });

    await expect(
      service.confirm('user-1', { generationId: 'gen-1', draft }),
    ).resolves.toEqual({
      generationId: 'gen-1',
      status: 'confirmed',
      courseId: 'course-1',
      title: draft.course.title,
    });
    expect(persist.persistDraft).not.toHaveBeenCalled();
  });

  it('hides another user generation on confirm', async () => {
    generations.findByIdForOwner.mockResolvedValue(null);

    await expect(
      service.confirm('user-1', { generationId: 'gen-2', draft }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('loads a job target when generate receives jobTargetId', async () => {
    career.getTargetForOwner.mockResolvedValue({
      id: 'job-1',
      title: 'Backend Engineer',
      jdText: 'Need NestJS',
      skills: [{ name: 'NestJS', requirement: 'must' }],
    });
    llm.generateJson.mockResolvedValue(JSON.stringify(draft));
    generations.markSucceeded.mockResolvedValue({
      id: 'gen-1',
      status: 'succeeded',
      output: draft,
    });

    await service.generate('user-1', { jobTargetId: 'job-1' });

    expect(career.getTargetForOwner).toHaveBeenCalledWith('user-1', 'job-1');
    expect(llm.generateJson).toHaveBeenCalledWith(
      expect.stringContaining('Backend Engineer'),
    );
  });

  it('rejects confirm when the course title already exists', async () => {
    generations.findByIdForOwner.mockResolvedValue({
      id: 'gen-1',
      userId: 'user-1',
      status: 'succeeded',
      output: draft,
    });
    persist.courseTitleExists.mockResolvedValue(true);

    await expect(
      service.confirm('user-1', { generationId: 'gen-1', draft }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
