import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from 'src/app/course/dto/id-param.dto';
import { EnrollmentService } from './enrollment.service';

@ApiTags('enrollment')
@ApiBearerAuth()
@Controller()
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Get('catalog/courses')
  @ApiOperation({ summary: 'List published courses' })
  listCatalog() {
    return this.enrollmentService.listCatalog();
  }

  @Get('catalog/courses/:id')
  @ApiOperation({ summary: 'Get one published course from the catalog' })
  getCatalogCourse(@Param() param: IdParamDto) {
    return this.enrollmentService.getCatalogCourse(param.id);
  }

  @Get('enrollment')
  @ApiOperation({ summary: 'List courses the current user is enrolled in' })
  listEnrolled(@User('id') userId: string) {
    return this.enrollmentService.listEnrolled(userId);
  }

  @Post('course/:id/enroll')
  @ApiOperation({ summary: 'Enroll in a published course' })
  enroll(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.enrollmentService.enroll(param.id, userId);
  }

  @Delete('course/:id/enroll')
  @ApiOperation({ summary: 'Unenroll from a course' })
  unenroll(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.enrollmentService.unenroll(param.id, userId);
  }

  @Post('course/:id/publish')
  @ApiOperation({ summary: 'Publish an owned course to the catalog' })
  publish(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.enrollmentService.publish(param.id, userId);
  }

  @Post('course/:id/unpublish')
  @ApiOperation({ summary: 'Unpublish an owned course' })
  unpublish(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.enrollmentService.unpublish(param.id, userId);
  }
}
