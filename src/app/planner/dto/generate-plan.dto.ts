import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';

export class GeneratePlanDto {
  @ValidateIf((dto: GeneratePlanDto) => !dto.jobTargetId)
  @IsString()
  @IsNotEmpty()
  goal?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  weeklyHours?: number;

  @IsUUID()
  @IsOptional()
  jobTargetId?: string;
}
