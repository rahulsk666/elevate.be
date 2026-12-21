import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class ParseResumeDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Optional job target to recompute the skill gap against',
  })
  @IsUUID()
  @IsOptional()
  jobTargetId?: string;
}
