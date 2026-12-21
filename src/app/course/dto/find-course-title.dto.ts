import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class FindCourseTitleDto {
  @ApiProperty()
  @IsString()
  title: string;
}
