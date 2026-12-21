import { Body, Controller, Get, Put } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { UpsertLearnerProfileDto } from './dto/upsert-learner-profile.dto';
import { UpsertLearnerSkillsDto } from './dto/upsert-learner-skills.dto';
import { LearnerService } from './learner.service';

@Controller()
export class LearnerController {
  constructor(private readonly learnerService: LearnerService) {}

  @Get('skills')
  listSkills() {
    return this.learnerService.listSkills();
  }

  @Get('learner/profile')
  getProfile(@User('id') userId: string) {
    return this.learnerService.getProfile(userId);
  }

  @Put('learner/profile')
  upsertProfile(
    @User('id') userId: string,
    @Body() dto: UpsertLearnerProfileDto,
  ) {
    return this.learnerService.upsertProfile(userId, dto);
  }

  @Get('learner/skills')
  getSkills(@User('id') userId: string) {
    return this.learnerService.getSkills(userId);
  }

  @Put('learner/skills')
  replaceSkills(
    @User('id') userId: string,
    @Body() dto: UpsertLearnerSkillsDto,
  ) {
    return this.learnerService.replaceSkills(userId, dto);
  }
}
