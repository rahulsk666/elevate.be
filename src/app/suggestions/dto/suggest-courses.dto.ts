import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class SuggestCoursesDto {
  @IsString()
  @IsNotEmpty()
  goal: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  weeklyHours?: number;
}
