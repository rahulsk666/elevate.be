import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { AskTutorDto } from './dto/ask-tutor.dto';
import { TutorService } from './tutor.service';

@ApiTags('tutor')
@ApiBearerAuth()
@Controller('tutor')
export class TutorController {
  constructor(private readonly tutorService: TutorService) {}

  @Post('ask')
  @ApiOperation({
    summary: 'Ask a cited question against owned lesson sources',
  })
  ask(@User('id') userId: string, @Body() dto: AskTutorDto) {
    return this.tutorService.ask(userId, dto);
  }
}
