import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class SuggestCoursesDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  goal: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  weeklyHours?: number;
}
