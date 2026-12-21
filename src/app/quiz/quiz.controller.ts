import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { IdParamDto } from 'src/app/course/dto/id-param.dto';
import { GenerateQuizDto } from './dto/generate-quiz.dto';
import { SubmitQuizAttemptDto } from './dto/submit-quiz-attempt.dto';
import { QuizService } from './quiz.service';

@ApiTags('quiz')
@ApiBearerAuth()
@Controller('quiz')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post('generate')
  @ApiOperation({ summary: 'Generate a quiz from a lesson or roadmap' })
  generate(@User('id') userId: string, @Body() dto: GenerateQuizDto) {
    return this.quizService.generate(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List quizzes owned by the current user' })
  list(@User('id') userId: string, @Query('lessonId') lessonId?: string) {
    return this.quizService.list(userId, lessonId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a quiz without revealing answers' })
  getOne(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.quizService.getQuizForTake(param.id, userId);
  }

  @Post(':id/attempt')
  @ApiOperation({ summary: 'Submit a quiz attempt and receive explanations' })
  submit(
    @Param() param: IdParamDto,
    @User('id') userId: string,
    @Body() dto: SubmitQuizAttemptDto,
  ) {
    return this.quizService.submitAttempt(param.id, userId, dto);
  }

  @Get(':id/attempts')
  @ApiOperation({ summary: 'List the current user attempts for a quiz' })
  attempts(@Param() param: IdParamDto, @User('id') userId: string) {
    return this.quizService.listAttempts(param.id, userId);
  }
}
