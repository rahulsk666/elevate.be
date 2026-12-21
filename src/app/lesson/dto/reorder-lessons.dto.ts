import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class ReorderLessonsDto {
  @ApiProperty({
    type: [String],
    description: 'Lesson ids in the desired order for this roadmap',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  lessonIds: string[];
}
