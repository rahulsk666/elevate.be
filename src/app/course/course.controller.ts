import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CourseService } from './course.service';
import { CourseAccessService } from 'src/app/enrollment/course-access.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from './dto/id-param.dto';
import { FindCourseTitleDto } from './dto/find-course-title.dto';

@ApiTags('course')
@ApiBearerAuth()
@Controller('course')
export class CourseController {
  constructor(
    private readonly courseService: CourseService,
    private readonly courseAccess: CourseAccessService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a course owned by the current user' })
  create(@Body() createCourseDto: CreateCourseDto, @User('id') userId: string) {
    return this.courseService.create(createCourseDto, userId);
  }

  @Get('search')
  @ApiOperation({ summary: 'Full-text search the current user courses' })
  findByTitle(@Query() query: FindCourseTitleDto, @User('id') userId: string) {
    return this.courseService.findByTitle(query.title, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List courses owned by the current user' })
  findAll(@User('id') userId: string) {
    return this.courseService.findAll(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one owned course' })
  findOne(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.courseAccess.requireReadableCourse(param.id, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an owned course' })
  update(
    @Param() param: IdParamDto,
    @Body() updateCourseDto: UpdateCourseDto,
    @User('id') userId: string,
  ) {
    return this.courseService.update(param.id, updateCourseDto, userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an owned course' })
  remove(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.courseService.delete(param.id, userId);
  }
}
