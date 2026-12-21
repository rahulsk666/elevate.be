import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class GenerateQuizDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((dto: GenerateQuizDto) => !dto.roadmapId)
  @IsUUID()
  lessonId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((dto: GenerateQuizDto) => !dto.lessonId)
  @IsUUID()
  @IsOptional()
  roadmapId?: string;
}
