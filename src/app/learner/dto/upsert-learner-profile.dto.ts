import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpsertLearnerProfileDto {
  @IsString()
  @IsOptional()
  headline?: string;

  @IsString()
  @IsOptional()
  targetRole?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  weeklyHours?: number;
}
