import {
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import {
  COURSE_REPOSITORY,
  type CourseRepository,
} from './repository/course.interface.repository';

@Injectable()
export class CourseService {
  constructor(
    @Inject(COURSE_REPOSITORY) private readonly courseRepo: CourseRepository,
  ) {}
  async create(createCourseDto: CreateCourseDto, userId: string) {
    return await this.courseRepo.create({
      ...createCourseDto,
      createdBy: userId,
      status: createCourseDto.status ?? 'draft',
    });
  }

  async findAll(userId: string) {
    return await this.courseRepo.findAll(userId);
  }

  async findById(id: string, userId: string) {
    const course = await this.courseRepo.findById(id);
    if (!course || course.createdBy !== userId) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  async findPublished(id: string) {
    const course = await this.courseRepo.findById(id);
    if (!course || course.status !== 'published') {
      return null;
    }
    return course;
  }

  async findByTitle(title: string, userId: string) {
    return await this.courseRepo.findByTitle(title, userId);
  }

  async findByCondition(condition: Record<string, any>, userId: string) {
    return await this.courseRepo.findByCondition({
      ...condition,
      created_by: userId,
    });
  }

  async update(id: string, updateCourseDto: UpdateCourseDto, userId: string) {
    const course = await this.courseRepo.findById(id);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    if (course.createdBy !== userId) {
      throw new ForbiddenException('You cannot update this course');
    }
    return await this.courseRepo.update(id, updateCourseDto);
  }

  async delete(id: string, userId: string) {
    const course = await this.courseRepo.findById(id);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    if (course.createdBy !== userId) {
      throw new ForbiddenException('You cannot delete this course');
    }
    const deleted = await this.courseRepo.delete(id);

    if (!deleted) {
      throw new InternalServerErrorException('Failed to delete course');
    }
  }
}
