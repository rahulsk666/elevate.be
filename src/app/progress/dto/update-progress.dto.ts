import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  PROGRESS_STATUSES,
  type ProgressStatus,
} from '../progress-status.types';

export class UpdateProgressDto {
  @ApiProperty({ enum: PROGRESS_STATUSES })
  @IsIn(PROGRESS_STATUSES)
  status: ProgressStatus;
}
