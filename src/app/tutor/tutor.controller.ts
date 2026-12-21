import { Body, Controller, Post } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { AskTutorDto } from './dto/ask-tutor.dto';
import { TutorService } from './tutor.service';

@Controller('tutor')
export class TutorController {
  constructor(private readonly tutorService: TutorService) {}

  @Post('ask')
  ask(@User('id') userId: string, @Body() dto: AskTutorDto) {
    return this.tutorService.ask(userId, dto);
  }
}
