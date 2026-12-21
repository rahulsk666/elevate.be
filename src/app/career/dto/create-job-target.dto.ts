import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateJobTargetDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  jdText?: string;
}
