import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import type { roadmapStatus } from '../types/roadmap-status.types';

export class CreateRoadmapDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  subtitle?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: ['draft', 'published', 'archived'] })
  @IsString()
  @IsIn(['draft', 'published', 'archived'])
  @IsOptional()
  roadmapStatus: roadmapStatus = 'draft';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  course_id: string;
}
