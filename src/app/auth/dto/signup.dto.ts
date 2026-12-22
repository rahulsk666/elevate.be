import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SignupDto {
  @ApiProperty({ example: 'Ada Lovelace' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'ada@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'ada_lovelace' })
  @IsString()
  @Matches(/^[a-zA-Z0-9_]{3,32}$/)
  username: string;

  @ApiProperty({ example: 'correct-horse' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
