import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LessonService } from './lesson.service';
import { User } from 'src/common/decorators/user.decorator';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { FindLessonIdDto } from './dto/find-lesson-id.dto';
import { FindLessonTitleDto } from './dto/find-lesson-title.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { ReorderLessonsDto } from './dto/reorder-lessons.dto';

@ApiTags('lesson')
@ApiBearerAuth()
@Controller('lesson')
export class LessonController {
  constructor(private readonly lessonService: LessonService) {}
  @Post()
  @ApiOperation({ summary: 'Create a lesson on an owned roadmap' })
  create(@Body() createLessonDto: CreateLessonDto, @User('id') userId: string) {
    return this.lessonService.create(createLessonDto, userId);
  }

  @Get('search')
  @ApiOperation({ summary: 'Full-text search the current user lessons' })
  findByTitle(@Query() query: FindLessonTitleDto, @User('id') userId: string) {
    return this.lessonService.findByTitle(query.title, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List lessons owned by the current user' })
  findAll(@User('id') userId: string) {
    return this.lessonService.findAll(userId);
  }

  @Get('roadmap/:id')
  @ApiOperation({ summary: 'List lessons for an owned roadmap' })
  findByRoadmap(@Param() param: FindLessonIdDto, @User('id') userId: string) {
    return this.lessonService.findByRoadmap(param.id, userId);
  }

  @Patch('roadmap/:id/order')
  @ApiOperation({ summary: 'Reorder lessons in an owned roadmap' })
  reorder(
    @Param() param: FindLessonIdDto,
    @Body() dto: ReorderLessonsDto,
    @User('id') userId: string,
  ) {
    return this.lessonService.reorder(param.id, dto.lessonIds, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one owned lesson' })
  findOne(@Param() param: FindLessonIdDto, @User('id') userId: string) {
    return this.lessonService.findReadableById(param.id, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an owned lesson' })
  update(
    @Param('id') id: string,
    @Body() updateLessonDto: UpdateLessonDto,
    @User('id') userId: string,
  ) {
    return this.lessonService.update(id, updateLessonDto, userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an owned lesson' })
  remove(@Param('id') id: string, @User('id') userId: string): Promise<void> {
    return this.lessonService.delete(id, userId);
  }
}
