import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsInt, Min } from 'class-validator';

export class SubmitQuizAttemptDto {
  @ApiProperty({
    type: [Number],
    description: 'Selected choice index for each question, in question order',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(0, { each: true })
  answers: number[];
}
