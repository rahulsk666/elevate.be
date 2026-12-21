import { Body, Controller, Post } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { SuggestCoursesDto } from './dto/suggest-courses.dto';
import { SuggestionsService } from './suggestions.service';

@Controller('suggestions')
export class SuggestionsController {
  constructor(private readonly suggestionsService: SuggestionsService) {}

  @Post('courses')
  suggestCourses(@User('id') userId: string, @Body() dto: SuggestCoursesDto) {
    return this.suggestionsService.suggestCourses(userId, dto);
  }
}
