import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export class LearnerSkillItemDto {
  @IsUUID()
  skillId: string;

  @IsIn(['have', 'partial', 'missing'])
  proficiency: 'have' | 'partial' | 'missing';
}

export class UpsertLearnerSkillsDto {
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => LearnerSkillItemDto)
  skills: LearnerSkillItemDto[];
}
