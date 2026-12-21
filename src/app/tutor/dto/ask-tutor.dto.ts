import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class AskTutorDto {
  @ApiProperty({ example: 'What is dependency injection?' })
  @IsString()
  @IsNotEmpty()
  question: string;
}
