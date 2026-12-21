import type { lessonType } from 'src/app/lesson/types/lesson-type.types';

export type PlannerLessonDraft = {
  title: string;
  lessonType: lessonType;
  url?: string;
  description?: string;
  estimatedMinutes?: number;
};

export type PlannerRoadmapDraft = {
  title: string;
  description?: string;
  lessons: PlannerLessonDraft[];
};

export type PlannerDraft = {
  course: {
    title: string;
    subtitle?: string;
    description?: string;
  };
  roadmaps: PlannerRoadmapDraft[];
};

export type PlannerConfirmResult = {
  generationId: string;
  status: 'confirmed';
  courseId: string;
  title: string;
};
