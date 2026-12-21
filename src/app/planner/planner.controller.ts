import { Body, Controller, Post } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { ConfirmPlanDto } from './dto/confirm-plan.dto';
import { GeneratePlanDto } from './dto/generate-plan.dto';
import { PlannerService } from './planner.service';

@Controller('planner')
export class PlannerController {
  constructor(private readonly plannerService: PlannerService) {}

  @Post('generate')
  generate(@User('id') userId: string, @Body() dto: GeneratePlanDto) {
    return this.plannerService.generate(userId, dto);
  }

  @Post('confirm')
  confirm(@User('id') userId: string, @Body() dto: ConfirmPlanDto) {
    return this.plannerService.confirm(userId, dto);
  }
}
