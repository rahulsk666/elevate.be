import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import type { lessonType } from '../types/lesson-type.types';

export class CreateLessonDto {
  @IsString()
  title: string;

  @ValidateIf(
    (lesson: CreateLessonDto) =>
      (lesson.lessonType ?? 'link') !== 'note' || lesson.url !== undefined,
  )
  @IsUrl()
  url?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsIn(['link', 'pdf', 'repo', 'note'])
  @IsOptional()
  lessonType: lessonType = 'link';

  @IsUUID()
  @IsNotEmpty()
  roadmap_id: string;
}
