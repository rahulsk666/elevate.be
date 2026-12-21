import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { ConfirmPlanDto } from './dto/confirm-plan.dto';
import { GeneratePlanDto } from './dto/generate-plan.dto';
import { PlannerService } from './planner.service';

@ApiTags('planner')
@ApiBearerAuth()
@Controller('planner')
export class PlannerController {
  constructor(private readonly plannerService: PlannerService) {}

  @Post('generate')
  @ApiOperation({ summary: 'Generate a course draft preview' })
  generate(@User('id') userId: string, @Body() dto: GeneratePlanDto) {
    return this.plannerService.generate(userId, dto);
  }

  @Post('confirm')
  @ApiOperation({ summary: 'Confirm a preview and persist the course tree' })
  confirm(@User('id') userId: string, @Body() dto: ConfirmPlanDto) {
    return this.plannerService.confirm(userId, dto);
  }
}
