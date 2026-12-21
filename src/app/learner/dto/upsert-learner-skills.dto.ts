import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class LearnerSkillItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  skillId: string;

  @ApiProperty({ enum: ['have', 'partial', 'missing'] })
  @IsIn(['have', 'partial', 'missing'])
  proficiency: 'have' | 'partial' | 'missing';
}

export class UpsertLearnerSkillsDto {
  @ApiProperty({ type: [LearnerSkillItemDto] })
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => LearnerSkillItemDto)
  skills: LearnerSkillItemDto[];
}
