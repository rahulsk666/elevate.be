import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { EmailOtpRecord, OtpPurpose } from './email-otp.types';

type EmailOtpRow = {
  id: string;
  user_id: string;
  purpose: OtpPurpose;
  code_hash: string;
  expires_at: Date;
  attempt_count: number;
  consumed_at: Date | null;
  created_at: Date;
};

@Injectable()
export class EmailOtpRepository {
  constructor(private readonly db: DatabaseService) {}

  async create(input: {
    userId: string;
    purpose: OtpPurpose;
    codeHash: string;
    expiresAt: Date;
  }): Promise<EmailOtpRecord> {
    const result = await this.db.runQuery<EmailOtpRow>(
      `
        INSERT INTO email_otps (user_id, purpose, code_hash, expires_at)
        VALUES ($1, $2, $3, $4)
        RETURNING id, user_id, purpose, code_hash, expires_at, attempt_count, consumed_at, created_at
      `,
      [input.userId, input.purpose, input.codeHash, input.expiresAt],
    );
    return mapOtp(result.rows[0]);
  }

  async findLatest(
    userId: string,
    purpose: OtpPurpose,
  ): Promise<EmailOtpRecord | null> {
    const result = await this.db.runQuery<EmailOtpRow>(
      `
        SELECT id, user_id, purpose, code_hash, expires_at, attempt_count, consumed_at, created_at
        FROM email_otps
        WHERE user_id = $1 AND purpose = $2
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [userId, purpose],
    );
    return result.rows[0] ? mapOtp(result.rows[0]) : null;
  }

  async findLatestActive(
    userId: string,
    purpose: OtpPurpose,
  ): Promise<EmailOtpRecord | null> {
    const result = await this.db.runQuery<EmailOtpRow>(
      `
        SELECT id, user_id, purpose, code_hash, expires_at, attempt_count, consumed_at, created_at
        FROM email_otps
        WHERE user_id = $1
          AND purpose = $2
          AND consumed_at IS NULL
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [userId, purpose],
    );
    return result.rows[0] ? mapOtp(result.rows[0]) : null;
  }

  async incrementAttempts(id: string): Promise<number> {
    const result = await this.db.runQuery<{ attempt_count: number }>(
      `
        UPDATE email_otps
        SET attempt_count = attempt_count + 1
        WHERE id = $1
        RETURNING attempt_count
      `,
      [id],
    );
    return result.rows[0]?.attempt_count ?? 0;
  }

  async consume(id: string): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE email_otps
        SET consumed_at = NOW()
        WHERE id = $1 AND consumed_at IS NULL
      `,
      [id],
    );
  }

  async consumeActive(userId: string, purpose: OtpPurpose): Promise<void> {
    await this.db.runQuery(
      `
        UPDATE email_otps
        SET consumed_at = NOW()
        WHERE user_id = $1
          AND purpose = $2
          AND consumed_at IS NULL
      `,
      [userId, purpose],
    );
  }
}

function mapOtp(row: EmailOtpRow): EmailOtpRecord {
  return {
    id: row.id,
    userId: row.user_id,
    purpose: row.purpose,
    codeHash: row.code_hash,
    expiresAt: row.expires_at,
    attemptCount: row.attempt_count,
    consumedAt: row.consumed_at,
    createdAt: row.created_at,
  };
}
