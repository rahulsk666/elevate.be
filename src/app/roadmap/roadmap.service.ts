import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CourseService } from 'src/app/course/course.service';
import { CourseAccessService } from 'src/app/enrollment/course-access.service';
import { CreateRoadmapDto } from './dto/create-roadmap.dto';
import { UpdateRoadmapDto } from './dto/update-roadmap.dto';
import {
  ROADMAP_REPOSITOTY,
  type roadmapRepository,
} from './repository/roadmap.interface.repository';
import {
  COURSE_ROADMAP_REPOSITOTY,
  type courseRoadmapRepository,
} from './repository/course_roadmap.interface.repository';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class RoadmapService {
  constructor(
    @Inject(ROADMAP_REPOSITOTY)
    private readonly roadmapRepo: roadmapRepository,
    @Inject(COURSE_ROADMAP_REPOSITOTY)
    private readonly courseRoadmapRepo: courseRoadmapRepository,
    private readonly db: DatabaseService,
    private readonly courseService: CourseService,
    private readonly courseAccess: CourseAccessService,
  ) {}
  async create(createRoadmapDto: CreateRoadmapDto, userId: string) {
    const { course_id, ...roadmapData } = createRoadmapDto;
    await this.courseService.findById(course_id, userId);
    return await this.db.runInTransaction(async (client) => {
      const roadmap = await this.roadmapRepo.create(
        {
          ...roadmapData,
          createdBy: userId,
          roadmapStatus: roadmapData.roadmapStatus ?? 'draft',
        },
        client,
      );
      await this.courseRoadmapRepo.link(course_id, roadmap.id, client);
      return roadmap;
    });
  }

  async findAll(userId: string) {
    return await this.roadmapRepo.findAll(userId);
  }

  async findById(id: string, userId: string) {
    const roadmap = await this.roadmapRepo.findById(id);
    if (!roadmap || roadmap.createdBy !== userId) {
      throw new NotFoundException('Roadmap not found');
    }
    return roadmap;
  }

  async findReadableById(id: string, userId: string) {
    const roadmap = await this.roadmapRepo.findById(id);
    if (!roadmap) {
      throw new NotFoundException('Roadmap not found');
    }
    await this.courseAccess.requireReadableRoadmap(id, userId);
    return roadmap;
  }

  async findByCourse(course_id: string, userId: string) {
    await this.courseAccess.requireReadableCourse(course_id, userId);
    return await this.roadmapRepo.findByCourseId(course_id);
  }

  async findByTitle(title: string, userId: string) {
    return await this.roadmapRepo.findByTitle(title, userId);
  }

  async update(id: string, updateRoadmapDto: UpdateRoadmapDto, userId: string) {
    const roadmap = await this.roadmapRepo.findById(id);
    if (!roadmap) {
      throw new NotFoundException('Roadmap not found');
    }
    if (roadmap.createdBy !== userId) {
      throw new ForbiddenException('You cannot update this roadmap');
    }
    return await this.roadmapRepo.update(id, updateRoadmapDto);
  }

  async delete(id: string, userId: string) {
    const roadmap = await this.roadmapRepo.findById(id);

    if (!roadmap) {
      throw new NotFoundException('Roadmap not found');
    }

    if (roadmap.createdBy !== userId) {
      throw new ForbiddenException('You cannot delete this roadmap');
    }
    const deleted = await this.roadmapRepo.delete(id);

    if (!deleted) {
      throw new InternalServerErrorException('Failed to delete roadmap');
    }
  }

  async reorder(courseId: string, roadmapIds: string[], userId: string) {
    await this.courseService.findById(courseId, userId);
    const existing = await this.courseRoadmapRepo.listRoadmapIds(courseId);
    this.assertSameIds(existing, roadmapIds, 'roadmap');
    await this.courseRoadmapRepo.reorder(courseId, roadmapIds);
    return this.roadmapRepo.findByCourse(courseId, userId);
  }

  private assertSameIds(existing: string[], incoming: string[], label: string) {
    if (existing.length !== incoming.length) {
      throw new BadRequestException(
        `Reorder must include every ${label} in the parent`,
      );
    }
    const existingSet = new Set(existing);
    if (incoming.some((id) => !existingSet.has(id))) {
      throw new BadRequestException(`Reorder contains an unknown ${label} id`);
    }
    if (new Set(incoming).size !== incoming.length) {
      throw new BadRequestException(`Reorder contains duplicate ${label} ids`);
    }
  }
}
