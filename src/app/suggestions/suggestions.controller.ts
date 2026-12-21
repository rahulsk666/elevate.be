import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { SuggestCoursesDto } from './dto/suggest-courses.dto';
import { SuggestionsService } from './suggestions.service';

@ApiTags('suggestions')
@ApiBearerAuth()
@Controller('suggestions')
export class SuggestionsController {
  constructor(private readonly suggestionsService: SuggestionsService) {}

  @Post('courses')
  @ApiOperation({
    summary: 'Suggest library matches and AI draft titles for a goal',
  })
  suggestCourses(@User('id') userId: string, @Body() dto: SuggestCoursesDto) {
    return this.suggestionsService.suggestCourses(userId, dto);
  }
}
