import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class PasswordLoginDto {
  @ApiProperty({ example: 'ada@example.com' })
  @IsString()
  @MinLength(3)
  @MaxLength(320)
  identifier: string;

  @ApiProperty({ example: 'correct-horse' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
