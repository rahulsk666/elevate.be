import { IsNotEmpty, IsString } from 'class-validator';

export class AskTutorDto {
  @IsString()
  @IsNotEmpty()
  question: string;
}
