import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from 'src/app/course/dto/id-param.dto';
import { CareerService } from './career.service';
import { CreateJobTargetDto } from './dto/create-job-target.dto';
import { ParseResumeDto } from './dto/parse-resume.dto';

@ApiTags('career')
@ApiBearerAuth()
@Controller('career')
export class CareerController {
  constructor(private readonly careerService: CareerService) {}

  @Post('targets')
  @ApiOperation({
    summary: 'Create a job target and return a skill-gap report',
  })
  createTarget(@User('id') userId: string, @Body() dto: CreateJobTargetDto) {
    return this.careerService.createTarget(userId, dto);
  }

  @Get('targets')
  @ApiOperation({ summary: 'List job targets for the current user' })
  listTargets(@User('id') userId: string) {
    return this.careerService.listTargets(userId);
  }

  @Get('targets/:id')
  @ApiOperation({ summary: 'Reopen a job target skill-gap report' })
  getTarget(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.careerService.getTargetReport(userId, param.id);
  }

  @Post('resume')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        jobTargetId: { type: 'string', format: 'uuid' },
      },
      required: ['file'],
    },
  })
  @ApiOperation({
    summary:
      'Parse a PDF resume, extract a bio, and map skills onto the catalog',
    description:
      'Extracts text from a PDF, writes a bio when the profile bio is empty, maps skills onto the catalog, writes matching learner skills as have, and optionally recomputes a job-target gap report.',
  })
  parseResume(
    @User('id') userId: string,
    @UploadedFile() file: { buffer: Buffer; mimetype: string } | undefined,
    @Body() dto: ParseResumeDto,
  ) {
    return this.careerService.parseResume(userId, file, dto);
  }
}
