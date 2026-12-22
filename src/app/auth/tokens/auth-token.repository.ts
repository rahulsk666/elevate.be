import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { AuthTokenPurpose, AuthTokenRecord } from './auth-token.types';

type AuthTokenRow = {
  id: string;
  user_id: string;
  purpose: AuthTokenPurpose;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
};

@Injectable()
export class AuthTokenRepository {
  constructor(private readonly db: DatabaseService) {}

  async create(input: {
    userId: string;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<AuthTokenRecord> {
    const result = await this.db.runQuery<AuthTokenRow>(
      `
        INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
        VALUES ($1, $2, $3, $4)
        RETURNING id, user_id, purpose, token_hash, expires_at, used_at, created_at
      `,
      [input.userId, input.purpose, input.tokenHash, input.expiresAt],
    );
    return mapToken(result.rows[0]);
  }

  async findValidByHash(
    tokenHash: string,
    purpose: AuthTokenPurpose,
  ): Promise<AuthTokenRecord | null> {
    const result = await this.db.runQuery<AuthTokenRow>(
      `
        SELECT id, user_id, purpose, token_hash, expires_at, used_at, created_at
        FROM auth_tokens
        WHERE token_hash = $1
          AND purpose = $2
          AND used_at IS NULL
        LIMIT 1
      `,
      [tokenHash, purpose],
    );
    return result.rows[0] ? mapToken(result.rows[0]) : null;
  }

  async markUsed(id: string): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE auth_tokens
        SET used_at = NOW()
        WHERE id = $1 AND used_at IS NULL
      `,
      [id],
    );
  }

  async invalidateActive(
    userId: string,
    purpose: AuthTokenPurpose,
  ): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE auth_tokens
        SET used_at = NOW()
        WHERE user_id = $1
          AND purpose = $2
          AND used_at IS NULL
      `,
      [userId, purpose],
    );
  }
}

function mapToken(row: AuthTokenRow): AuthTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    purpose: row.purpose,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  };
}
