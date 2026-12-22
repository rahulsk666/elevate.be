import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserPgRepository } from './repository/user.repository';
import { User } from './entities/user.entity';
import { CreatePasswordUserInput, PasswordUser } from 'src/types/user.types';

@Injectable()
export class UserService {
  constructor(private readonly userRepo: UserPgRepository) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    const user = await this.userRepo.create(createUserDto);
    return user;
  }

  async createPasswordUser(input: CreatePasswordUserInput): Promise<User> {
    const existingEmail = await this.userRepo.findByEmail(input.email);
    if (existingEmail) {
      throw new ConflictException('Email already registered');
    }
    const existingUsername = await this.userRepo.findByUsername(input.username);
    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }
    return this.userRepo.createPasswordUser(input);
  }

  async findAll(): Promise<User[]> {
    const users: User[] = await this.userRepo.findAll();
    return users;
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.userRepo.findById(id);
    if (!user) throw new NotFoundException(`User not found with ${id}`);
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.userRepo.findByEmail(email);
    return user;
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepo.findByUsername(username);
  }

  async findPasswordUserByIdentifier(
    identifier: string,
  ): Promise<PasswordUser | null> {
    if (identifier.includes('@')) {
      return this.userRepo.findPasswordUserByEmail(identifier);
    }
    return this.userRepo.findPasswordUserByUsername(identifier);
  }

  async findPasswordUserByEmail(email: string): Promise<PasswordUser | null> {
    return this.userRepo.findPasswordUserByEmail(email);
  }

  async findPasswordUserById(id: string): Promise<PasswordUser | null> {
    return this.userRepo.findPasswordUserById(id);
  }

  async updateUser(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const dto = { ...updateUserDto };
    if (dto.username) {
      dto.username = dto.username.trim().toLowerCase();
    }
    if (dto.email) {
      dto.email = dto.email.trim().toLowerCase();
    }
    const user = await this.userRepo.update(id, dto);
    return user;
  }

  async markEmailVerified(id: string): Promise<User> {
    return this.userRepo.markEmailVerified(id);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<User> {
    return this.userRepo.updatePasswordHash(id, passwordHash);
  }

  async updateHashedRefreshToken(
    id: string,
    hashedRefreshToken: string | null,
  ): Promise<User> {
    const user = await this.userRepo.updateHashedRefreshToken(
      id,
      hashedRefreshToken,
    );
    return user;
  }
}
