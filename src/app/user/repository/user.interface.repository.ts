import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { User } from '../entities/user.entity';
import { CreatePasswordUserInput, PasswordUser } from 'src/types/user.types';

export const USER_REPOSITORY = 'USER_REPOSITORY';

export interface UserRepository {
  create(user: CreateUserDto): Promise<User>;
  createPasswordUser(user: CreatePasswordUserInput): Promise<User>;
  findAll(): Promise<User[]>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findPasswordUserByEmail(email: string): Promise<PasswordUser | null>;
  findPasswordUserByUsername(username: string): Promise<PasswordUser | null>;
  findPasswordUserById(id: string): Promise<PasswordUser | null>;
  update(id: string, user: UpdateUserDto): Promise<User>;
  markEmailVerified(id: string): Promise<User>;
  updatePasswordHash(id: string, passwordHash: string): Promise<User>;
  updateHashedRefreshToken(
    userId: string,
    hashedRefreshToken: string | null,
  ): Promise<User>;
}
