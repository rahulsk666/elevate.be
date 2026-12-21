import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';

export class GeneratePlanDto {
  @ApiPropertyOptional({ example: 'Learn NestJS and PostgreSQL' })
  @ValidateIf((dto: GeneratePlanDto) => !dto.jobTargetId)
  @IsString()
  @IsNotEmpty()
  goal?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  weeklyHours?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsUUID()
  @IsOptional()
  jobTargetId?: string;
}
