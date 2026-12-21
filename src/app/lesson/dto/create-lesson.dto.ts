import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { LESSON_TYPES, type lessonType } from '../types/lesson-type.types';

export class CreateLessonDto {
  @ApiProperty({ example: 'Nest providers' })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    description:
      'Required for link, pdf, repo, and video lessons. Video URLs must be YouTube.',
  })
  @ValidateIf(
    (lesson: CreateLessonDto) =>
      (lesson.lessonType ?? 'link') !== 'note' || lesson.url !== undefined,
  )
  @IsUrl()
  url?: string;

  @ApiPropertyOptional({ example: 'Watch the providers overview.' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    enum: LESSON_TYPES,
    default: 'link',
  })
  @IsString()
  @IsIn(LESSON_TYPES)
  @IsOptional()
  lessonType: lessonType = 'link';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  roadmap_id: string;
}
