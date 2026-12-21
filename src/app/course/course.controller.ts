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
import { CourseService } from './course.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from './dto/id-param.dto';
import { FindCourseTitleDto } from './dto/find-course-title.dto';

@Controller('course')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @Post()
  create(@Body() createCourseDto: CreateCourseDto, @User('id') userId: string) {
    return this.courseService.create(createCourseDto, userId);
  }

  @Get('search')
  findByTitle(@Query() query: FindCourseTitleDto, @User('id') userId: string) {
    return this.courseService.findByTitle(query.title, userId);
  }

  @Get()
  findAll(@User('id') userId: string) {
    return this.courseService.findAll(userId);
  }

  @Get(':id')
  findOne(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.courseService.findById(param.id, userId);
  }

  @Patch(':id')
  update(
    @Param() param: IdParamDto,
    @Body() updateCourseDto: UpdateCourseDto,
    @User('id') userId: string,
  ) {
    return this.courseService.update(param.id, updateCourseDto, userId);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.courseService.delete(param.id, userId);
  }
}
