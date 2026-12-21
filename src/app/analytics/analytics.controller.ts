import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @ApiOperation({
    summary: 'Dashboard analytics for owned and enrolled courses',
  })
  dashboard(@User('id') userId: string) {
    return this.analyticsService.dashboard(userId);
  }

  @Get('quiz-suggestions')
  @ApiOperation({
    summary: 'Suggest quiz practice from owned and enrolled lessons',
  })
  quizSuggestions(@User('id') userId: string) {
    return this.analyticsService.quizSuggestions(userId);
  }
}
