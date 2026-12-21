import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import {
  LESSON_REPOSITORY,
  type lessonRepository,
} from './repository/lesson.interface.repository';
import {
  ROADMAP_LESSON_REPOSITORY,
  type roadmapLessonRepository,
} from './repository/roadmap_lesson.interface.repository';
import { CourseAccessService } from 'src/app/enrollment/course-access.service';
import { RoadmapService } from 'src/app/roadmap/roadmap.service';
import { ChunkIndexerService } from 'src/app/search/chunk-indexer.service';
import { DatabaseService } from 'src/database/database.service';
import { isYoutubeUrl } from './youtube-url';
import type { lessonType } from './types/lesson-type.types';

@Injectable()
export class LessonService {
  constructor(
    @Inject(LESSON_REPOSITORY) private readonly lessonRepo: lessonRepository,
    @Inject(ROADMAP_LESSON_REPOSITORY)
    private readonly roadmaplessonRepo: roadmapLessonRepository,
    private readonly db: DatabaseService,
    private readonly indexer: ChunkIndexerService,
    private readonly roadmapService: RoadmapService,
    private readonly courseAccess: CourseAccessService,
  ) {}
  async create(createLessonDto: CreateLessonDto, userId: string) {
    const { roadmap_id, ...createLessonData } = createLessonDto;
    const lessonType = createLessonData.lessonType ?? 'link';
    this.assertLessonUrl(lessonType, createLessonData.url);
    await this.roadmapService.findById(roadmap_id, userId);
    const lesson = await this.db.runInTransaction(async (client) => {
      const created = await this.lessonRepo.create(
        {
          ...createLessonData,
          createdBy: userId,
          lessonType,
        },
        client,
      );
      await this.roadmaplessonRepo.link(roadmap_id, created.id, client);
      return created;
    });
    await this.indexer.indexLesson(lesson);
    return lesson;
  }

  async findAll(userId: string) {
    return await this.lessonRepo.findAll(userId);
  }

  async findById(id: string, userId: string) {
    const lesson = await this.lessonRepo.findById(id);
    if (!lesson || lesson.createdBy !== userId) {
      throw new NotFoundException('Lesson not found');
    }
    return lesson;
  }

  async findReadableById(id: string, userId: string) {
    const lesson = await this.lessonRepo.findById(id);
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }
    await this.courseAccess.requireReadableLesson(id, userId);
    return lesson;
  }

  async findByRoadmap(roadmap_id: string, userId: string) {
    await this.courseAccess.requireReadableRoadmap(roadmap_id, userId);
    return await this.lessonRepo.findByRoadmapId(roadmap_id);
  }

  async reorder(roadmapId: string, lessonIds: string[], userId: string) {
    await this.roadmapService.findById(roadmapId, userId);
    const existing = await this.roadmaplessonRepo.listLessonIds(roadmapId);
    if (existing.length !== lessonIds.length) {
      throw new BadRequestException(
        'Reorder must include every lesson in the roadmap',
      );
    }
    const existingSet = new Set(existing);
    if (lessonIds.some((id) => !existingSet.has(id))) {
      throw new BadRequestException('Reorder contains an unknown lesson id');
    }
    if (new Set(lessonIds).size !== lessonIds.length) {
      throw new BadRequestException('Reorder contains duplicate lesson ids');
    }
    await this.roadmaplessonRepo.reorder(roadmapId, lessonIds);
    return this.lessonRepo.findByRoadmap(roadmapId, userId);
  }

  async findByTitle(title: string, userId: string) {
    return await this.lessonRepo.findByTitle(title, userId);
  }

  async update(id: string, updateLessonDto: UpdateLessonDto, userId: string) {
    const lesson = await this.lessonRepo.findById(id);
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }
    if (lesson.createdBy !== userId) {
      throw new ForbiddenException('You cannot update this lesson');
    }
    const nextType = updateLessonDto.lessonType ?? lesson.lessonType;
    const nextUrl =
      updateLessonDto.url !== undefined ? updateLessonDto.url : lesson.url;
    this.assertLessonUrl(nextType, nextUrl ?? undefined);
    const updated = await this.lessonRepo.update(id, updateLessonDto);
    await this.indexer.indexLesson(updated);
    return updated;
  }

  private assertLessonUrl(lessonType: lessonType, url?: string) {
    if (lessonType !== 'note' && !url) {
      throw new BadRequestException('URL is required for this lesson type');
    }
    if (lessonType === 'video' && url && !isYoutubeUrl(url)) {
      throw new BadRequestException('Video lessons require a YouTube URL');
    }
  }

  async delete(id: string, userId: string) {
    const lesson = await this.lessonRepo.findById(id);

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    if (lesson.createdBy !== userId) {
      throw new ForbiddenException('You cannot delete this lesson');
    }
    const deleted = await this.lessonRepo.delete(id);

    if (!deleted) {
      throw new InternalServerErrorException('Failed to delete lesson');
    }
    await this.indexer.removeLesson(id);
  }
}
