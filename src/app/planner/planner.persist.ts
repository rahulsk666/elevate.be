import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { PlannerDraft } from 'src/app/ai/planner-draft';
import {
  COURSE_REPOSITORY,
  type CourseRepository,
} from 'src/app/course/repository/course.interface.repository';
import {
  LESSON_REPOSITORY,
  type lessonRepository,
} from 'src/app/lesson/repository/lesson.interface.repository';
import {
  ROADMAP_LESSON_REPOSITORY,
  type roadmapLessonRepository,
} from 'src/app/lesson/repository/roadmap_lesson.interface.repository';
import {
  COURSE_ROADMAP_REPOSITOTY,
  type courseRoadmapRepository,
} from 'src/app/roadmap/repository/course_roadmap.interface.repository';
import {
  ROADMAP_REPOSITOTY,
  type roadmapRepository,
} from 'src/app/roadmap/repository/roadmap.interface.repository';
import { ChunkIndexerService } from 'src/app/search/chunk-indexer.service';
import { DatabaseService } from 'src/database/database.service';

export type PersistedCourseTree = {
  courseId: string;
  title: string;
};

@Injectable()
export class PlannerPersistService {
  constructor(
    private readonly db: DatabaseService,
    @Inject(COURSE_REPOSITORY) private readonly courseRepo: CourseRepository,
    @Inject(ROADMAP_REPOSITOTY) private readonly roadmapRepo: roadmapRepository,
    @Inject(COURSE_ROADMAP_REPOSITOTY)
    private readonly courseRoadmapRepo: courseRoadmapRepository,
    @Inject(LESSON_REPOSITORY) private readonly lessonRepo: lessonRepository,
    @Inject(ROADMAP_LESSON_REPOSITORY)
    private readonly roadmapLessonRepo: roadmapLessonRepository,
    private readonly indexer: ChunkIndexerService,
  ) {}

  async courseTitleExists(userId: string, title: string): Promise<boolean> {
    const result = await this.db.runQuery<{ id: string }>(
      'SELECT id FROM courses WHERE created_by = $1 AND title = $2 LIMIT 1',
      [userId, title],
    );
    return result.rows.length > 0;
  }

  async persistDraft(
    userId: string,
    draft: PlannerDraft,
  ): Promise<PersistedCourseTree> {
    const persisted = await this.db.runInTransaction(
      async (client: PoolClient) => {
        const course = await this.courseRepo.create(
          {
            title: draft.course.title,
            subtitle: draft.course.subtitle,
            description: draft.course.description,
            createdBy: userId,
            status: 'draft',
          },
          client,
        );
        const lessons: Array<{
          id: string;
          createdBy: string;
          title: string;
          description?: string | null;
        }> = [];

        for (const roadmapDraft of draft.roadmaps) {
          const roadmap = await this.roadmapRepo.create(
            {
              title: roadmapDraft.title,
              description: roadmapDraft.description,
              createdBy: userId,
              roadmapStatus: 'draft',
            },
            client,
          );
          await this.courseRoadmapRepo.link(course.id, roadmap.id, client);

          for (const lessonDraft of roadmapDraft.lessons) {
            const lesson = await this.lessonRepo.create(
              {
                title: lessonDraft.title,
                url: lessonDraft.url,
                description: lessonDraft.description,
                lessonType: lessonDraft.lessonType,
                createdBy: userId,
              },
              client,
            );
            await this.roadmapLessonRepo.link(roadmap.id, lesson.id, client);
            lessons.push(lesson);
          }
        }

        return { courseId: course.id, title: course.title, lessons };
      },
    );

    for (const lesson of persisted.lessons) {
      await this.indexer.indexLesson(lesson);
    }

    return { courseId: persisted.courseId, title: persisted.title };
  }

  async findCourseTree(
    userId: string,
    courseId: string,
  ): Promise<PersistedCourseTree | null> {
    const course = await this.courseRepo.findById(courseId);
    if (!course || course.createdBy !== userId) {
      return null;
    }
    return { courseId: course.id, title: course.title };
  }
}
