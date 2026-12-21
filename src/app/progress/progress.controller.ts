import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from 'src/app/course/dto/id-param.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { ProgressService } from './progress.service';

@ApiTags('progress')
@ApiBearerAuth()
@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Get('lesson/:id')
  @ApiOperation({ summary: 'Get lesson progress for the current user' })
  getLesson(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.progressService.getLessonProgress(param.id, userId);
  }

  @Put('lesson/:id')
  @ApiOperation({ summary: 'Update lesson progress for the current user' })
  updateLesson(
    @Param() param: IdParamDto,
    @Body() dto: UpdateProgressDto,
    @User('id') userId: string,
  ) {
    return this.progressService.updateLessonProgress(param.id, userId, dto);
  }

  @Get('roadmap/:id')
  @ApiOperation({ summary: 'Get roadmap completion rollup' })
  getRoadmap(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.progressService.getRoadmapProgress(param.id, userId);
  }

  @Get('course/:id')
  @ApiOperation({ summary: 'Get course completion rollup' })
  getCourse(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.progressService.getCourseProgress(param.id, userId);
  }
}
