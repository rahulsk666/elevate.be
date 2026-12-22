import {
  IsEmail,
  IsLowercase,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
} from 'class-validator';

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsEmail()
  @IsLowercase()
  email: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9_]{3,32}$/)
  username?: string;

  @IsUrl()
  avatarUrl?: string;

  @IsString()
  bio?: string;

  @IsString()
  hashedRefreshToken?: string | null;
}
