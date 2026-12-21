import { Body, Controller, Post } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { CareerService } from './career.service';
import { CreateJobTargetDto } from './dto/create-job-target.dto';

@Controller('career')
export class CareerController {
  constructor(private readonly careerService: CareerService) {}

  @Post('targets')
  createTarget(@User('id') userId: string, @Body() dto: CreateJobTargetDto) {
    return this.careerService.createTarget(userId, dto);
  }
}
