import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class ReorderRoadmapsDto {
  @ApiProperty({
    type: [String],
    description: 'Roadmap ids in the desired order for this course',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  roadmapIds: string[];
}
