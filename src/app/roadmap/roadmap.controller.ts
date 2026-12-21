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
import { RoadmapService } from './roadmap.service';
import { User } from 'src/common/decorators/user.decorator';
import { CreateRoadmapDto } from './dto/create-roadmap.dto';
import { FindRoadmapIdDto } from './dto/find-roadmap-id.dto';
import { FindRoadmapTitleDto } from './dto/find-roadmap-title.dto';
import { UpdateRoadmapDto } from './dto/update-roadmap.dto';
import { ReorderRoadmapsDto } from './dto/reorder-roadmaps.dto';

@ApiTags('roadmap')
@ApiBearerAuth()
@Controller('roadmap')
export class RoadmapController {
  constructor(private readonly roadmapService: RoadmapService) {}
  @Post()
  @ApiOperation({ summary: 'Create a roadmap on an owned course' })
  create(
    @Body() createRoadmapDto: CreateRoadmapDto,
    @User('id') userId: string,
  ) {
    return this.roadmapService.create(createRoadmapDto, userId);
  }

  @Get('search')
  @ApiOperation({ summary: 'Full-text search the current user roadmaps' })
  findByTitle(@Query() query: FindRoadmapTitleDto, @User('id') userId: string) {
    return this.roadmapService.findByTitle(query.title, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List roadmaps owned by the current user' })
  findAll(@User('id') userId: string) {
    return this.roadmapService.findAll(userId);
  }

  @Get('course/:id')
  @ApiOperation({ summary: 'List roadmaps for an owned course' })
  findByCourse(@Param() param: FindRoadmapIdDto, @User('id') userId: string) {
    return this.roadmapService.findByCourse(param.id, userId);
  }

  @Patch('course/:id/order')
  @ApiOperation({ summary: 'Reorder roadmaps in an owned course' })
  reorder(
    @Param() param: FindRoadmapIdDto,
    @Body() dto: ReorderRoadmapsDto,
    @User('id') userId: string,
  ) {
    return this.roadmapService.reorder(param.id, dto.roadmapIds, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one owned roadmap' })
  findOne(@Param() param: FindRoadmapIdDto, @User('id') userId: string) {
    return this.roadmapService.findReadableById(param.id, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an owned roadmap' })
  update(
    @Param('id') id: string,
    @Body() updateRoadmapDto: UpdateRoadmapDto,
    @User('id') userId: string,
  ) {
    return this.roadmapService.update(id, updateRoadmapDto, userId);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an owned roadmap' })
  remove(@Param('id') id: string, @User('id') userId: string): Promise<void> {
    return this.roadmapService.delete(id, userId);
  }
}
