import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class FindRoadmapTitleDto {
  @ApiProperty()
  @IsString()
  title: string;
}
