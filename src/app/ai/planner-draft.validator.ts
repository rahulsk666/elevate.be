import { UnprocessableEntityException } from '@nestjs/common';
import {
  LESSON_TYPES,
  type lessonType,
} from 'src/app/lesson/types/lesson-type.types';
import { isYoutubeUrl } from 'src/app/lesson/youtube-url';
import type {
  PlannerDraft,
  PlannerLessonDraft,
  PlannerRoadmapDraft,
} from './planner-draft';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asOptionalString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new UnprocessableEntityException(
      'Planner draft contains invalid text',
    );
  }
  return value;
}

function asRequiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new UnprocessableEntityException(`Planner draft is missing ${field}`);
  }
  return value.trim();
}

function parseLesson(value: unknown): PlannerLessonDraft {
  if (!isRecord(value)) {
    throw new UnprocessableEntityException('Planner lesson is invalid');
  }
  const lessonType = asRequiredString(
    value.lessonType,
    'lessonType',
  ) as lessonType;
  if (!LESSON_TYPES.includes(lessonType)) {
    throw new UnprocessableEntityException('Planner lesson type is invalid');
  }
  const url = asOptionalString(value.url);
  if (lessonType !== 'note' && !url) {
    throw new UnprocessableEntityException(
      'URL is required for this lesson type',
    );
  }
  if (url) {
    try {
      new URL(url);
    } catch {
      throw new UnprocessableEntityException('Planner lesson URL is invalid');
    }
  }
  if (lessonType === 'video' && url && !isYoutubeUrl(url)) {
    throw new UnprocessableEntityException(
      'Video lessons require a YouTube URL',
    );
  }
  const estimatedMinutes =
    value.estimatedMinutes === undefined
      ? undefined
      : Number(value.estimatedMinutes);
  if (
    estimatedMinutes !== undefined &&
    (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 0)
  ) {
    throw new UnprocessableEntityException(
      'Planner lesson estimatedMinutes is invalid',
    );
  }
  return {
    title: asRequiredString(value.title, 'lesson title'),
    lessonType,
    url,
    description: asOptionalString(value.description),
    estimatedMinutes,
  };
}

function parseRoadmap(value: unknown): PlannerRoadmapDraft {
  if (
    !isRecord(value) ||
    !Array.isArray(value.lessons) ||
    value.lessons.length === 0
  ) {
    throw new UnprocessableEntityException(
      'Planner roadmap must include at least one lesson',
    );
  }
  return {
    title: asRequiredString(value.title, 'roadmap title'),
    description: asOptionalString(value.description),
    lessons: value.lessons.map(parseLesson),
  };
}

export function parsePlannerDraft(value: unknown): PlannerDraft {
  const raw =
    typeof value === 'string'
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            throw new UnprocessableEntityException(
              'Planner model output is not valid JSON',
            );
          }
        })()
      : value;

  if (!isRecord(raw) || !isRecord(raw.course) || !Array.isArray(raw.roadmaps)) {
    throw new UnprocessableEntityException('Planner draft is invalid');
  }
  if (raw.roadmaps.length === 0) {
    throw new UnprocessableEntityException(
      'Planner draft must include at least one roadmap',
    );
  }

  return {
    course: {
      title: asRequiredString(raw.course.title, 'course title'),
      subtitle: asOptionalString(raw.course.subtitle),
      description: asOptionalString(raw.course.description),
    },
    roadmaps: raw.roadmaps.map(parseRoadmap),
  };
}
