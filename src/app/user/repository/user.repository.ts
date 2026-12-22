import { DatabaseService } from 'src/database/database.service';
import { UserRepository } from './user.interface.repository';
import { User } from '../entities/user.entity';
import {
  createPasswordUserQuery,
  createUserQuery,
} from '../query/createUserQuery';
import { CreateUserDto } from '../dto/create-user.dto';
import { plainToInstance } from 'class-transformer';
import {
  selectAllUsersQuery,
  selectPasswordUserByConditionQuery,
  selectUserByConditionQuery,
} from '../query/findUserQuery';
import {
  markEmailVerifiedQuery,
  updatePasswordHashQuery,
  updateUserQuery,
} from '../query/updateUserQuery';
import { UpdateUserDto } from '../dto/update-user.dto';
import { QueryResult } from 'pg';
import {
  CreatePasswordUserInput,
  PasswordUser,
  UserRow,
} from 'src/types/user.types';
import { ConflictException, Injectable } from '@nestjs/common';

@Injectable()
export class UserPgRepository implements UserRepository {
  constructor(private readonly db: DatabaseService) {}

  async create(user: CreateUserDto): Promise<User> {
    const { query, values } = createUserQuery(user);
    const result = await this.db.runQuery(query, values);
    return plainToInstance(User, result.rows[0]);
  }

  async createPasswordUser(user: CreatePasswordUserInput): Promise<User> {
    const { query, values } = createPasswordUserQuery(user);
    try {
      const result = await this.db.runQuery(query, values);
      return plainToInstance(User, result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async findAll(): Promise<User[]> {
    const query = selectAllUsersQuery();
    const result = await this.db.runQuery(query);
    return plainToInstance(User, result.rows);
  }

  async findById(id: string): Promise<User | null> {
    const { query, values } = selectUserByConditionQuery('id', id);
    const result: QueryResult<UserRow> = await this.db.runQuery(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return plainToInstance(User, result.rows[0]);
  }

  async findByEmail(email: string): Promise<User | null> {
    const { query, values } = selectUserByConditionQuery('email', email);
    const result: QueryResult<UserRow> = await this.db.runQuery(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return plainToInstance(User, result.rows[0]);
  }

  async findByUsername(username: string): Promise<User | null> {
    const { query, values } = selectUserByConditionQuery('username', username);
    const result: QueryResult<UserRow> = await this.db.runQuery(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return plainToInstance(User, result.rows[0]);
  }

  async findPasswordUserByEmail(email: string): Promise<PasswordUser | null> {
    const { query, values } = selectPasswordUserByConditionQuery(
      'email',
      email,
    );
    const result = await this.db.runQuery<PasswordUser>(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return row;
  }

  async findPasswordUserByUsername(
    username: string,
  ): Promise<PasswordUser | null> {
    const { query, values } = selectPasswordUserByConditionQuery(
      'username',
      username,
    );
    const result = await this.db.runQuery<PasswordUser>(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return row;
  }

  async findPasswordUserById(id: string): Promise<PasswordUser | null> {
    const { query, values } = selectPasswordUserByConditionQuery('id', id);
    const result = await this.db.runQuery<PasswordUser>(query, values);
    const row = result.rows[0];
    if (!row) return null;
    return row;
  }

  async update(id: string, user: UpdateUserDto): Promise<User> {
    const { query, values } = updateUserQuery(id, user);
    try {
      const result = await this.db.runQuery(query, values);
      return plainToInstance(User, result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Username already taken');
      }
      throw error;
    }
  }

  async markEmailVerified(id: string): Promise<User> {
    const { query, values } = markEmailVerifiedQuery(id);
    const result = await this.db.runQuery(query, values);
    return plainToInstance(User, result.rows[0]);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<User> {
    const { query, values } = updatePasswordHashQuery(id, passwordHash);
    const result = await this.db.runQuery(query, values);
    return plainToInstance(User, result.rows[0]);
  }

  async updateHashedRefreshToken(
    userId: string,
    hashedRefreshToken: string | null,
  ): Promise<User> {
    const dto: UpdateUserDto = { hashedRefreshToken };
    const { query, values } = updateUserQuery(userId, dto);
    const result = await this.db.runQuery(query, values);
    return result.rows[0] as User;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}
