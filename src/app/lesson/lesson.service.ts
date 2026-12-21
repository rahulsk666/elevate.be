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
import { ChunkIndexerService } from 'src/app/search/chunk-indexer.service';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class LessonService {
  constructor(
    @Inject(LESSON_REPOSITORY) private readonly lessonRepo: lessonRepository,
    @Inject(ROADMAP_LESSON_REPOSITORY)
    private readonly roadmaplessonRepo: roadmapLessonRepository,
    private readonly db: DatabaseService,
    private readonly indexer: ChunkIndexerService,
  ) {}
  async create(createLessonDto: CreateLessonDto, userId: string) {
    const { roadmap_id, ...createLessonData } = createLessonDto;
    const lessonType = createLessonData.lessonType ?? 'link';
    if (lessonType !== 'note' && !createLessonData.url) {
      throw new BadRequestException('URL is required for this lesson type');
    }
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

  async findByRoadmap(roadmap_id: string, userId: string) {
    return await this.lessonRepo.findByRoadmap(roadmap_id, userId);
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
    const updated = await this.lessonRepo.update(id, updateLessonDto);
    await this.indexer.indexLesson(updated);
    return updated;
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
