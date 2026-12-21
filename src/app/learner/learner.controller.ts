import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpsertLearnerProfileDto } from './dto/upsert-learner-profile.dto';
import { UpsertLearnerSkillsDto } from './dto/upsert-learner-skills.dto';
import { LearnerService } from './learner.service';

@ApiTags('learner')
@ApiBearerAuth()
@Controller()
export class LearnerController {
  constructor(private readonly learnerService: LearnerService) {}

  @Get('skills')
  @ApiOperation({ summary: 'List the canonical skill catalog' })
  listSkills() {
    return this.learnerService.listSkills();
  }

  @Post('skills')
  @ApiOperation({ summary: 'Add a skill to the catalog' })
  createSkill(@Body() dto: CreateSkillDto) {
    return this.learnerService.createSkill(dto);
  }

  @Get('learner/profile')
  @ApiOperation({ summary: 'Get the current learner profile' })
  getProfile(@User('id') userId: string) {
    return this.learnerService.getProfile(userId);
  }

  @Put('learner/profile')
  @ApiOperation({ summary: 'Create or update the current learner profile' })
  upsertProfile(
    @User('id') userId: string,
    @Body() dto: UpsertLearnerProfileDto,
  ) {
    return this.learnerService.upsertProfile(userId, dto);
  }

  @Get('learner/skills')
  @ApiOperation({ summary: 'List the current learner skill proficiencies' })
  getSkills(@User('id') userId: string) {
    return this.learnerService.getSkills(userId);
  }

  @Put('learner/skills')
  @ApiOperation({ summary: 'Replace the current learner skill proficiencies' })
  replaceSkills(
    @User('id') userId: string,
    @Body() dto: UpsertLearnerSkillsDto,
  ) {
    return this.learnerService.replaceSkills(userId, dto);
  }
}
