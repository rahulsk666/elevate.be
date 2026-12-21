import { UnprocessableEntityException } from '@nestjs/common';
import { parsePlannerDraft } from './planner-draft.validator';

const validDraft = {
  course: {
    title: 'NestJS Foundations',
    description: 'Learn NestJS from scratch',
  },
  roadmaps: [
    {
      title: 'Week 1',
      lessons: [
        {
          title: 'Modules and providers',
          lessonType: 'note',
          description: 'Read the NestJS docs',
        },
      ],
    },
  ],
};

describe('parsePlannerDraft', () => {
  it('accepts a valid planner draft', () => {
    expect(parsePlannerDraft(validDraft).course.title).toBe(
      'NestJS Foundations',
    );
  });

  it('rejects invalid model JSON', () => {
    expect(() => parsePlannerDraft({ course: { title: '' } })).toThrow(
      UnprocessableEntityException,
    );
  });

  it('requires a URL for non-note lessons', () => {
    expect(() =>
      parsePlannerDraft({
        ...validDraft,
        roadmaps: [
          {
            title: 'Week 1',
            lessons: [{ title: 'Docs', lessonType: 'link' }],
          },
        ],
      }),
    ).toThrow(UnprocessableEntityException);
  });
});
