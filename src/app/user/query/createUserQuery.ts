import { CreateUserDto } from '../dto/create-user.dto';
import { CreatePasswordUserInput } from 'src/types/user.types';

const USER_RETURNING = `
  RETURNING id,
    name,
    email,
    username,
    avatar_url,
    bio,
    email_verified_at AS "emailVerifiedAt",
    (email_verified_at IS NOT NULL) AS "emailVerified",
    (password_hash IS NOT NULL) AS "hasPassword",
    created_at AS "createdAt",
    updated_at AS "updatedAt"
`;

export function createUserQuery(user: CreateUserDto): {
  query: string;
  values: unknown[];
} {
  const columns: string[] = [];
  const placeholders: string[] = [];
  const values: unknown[] = [];
  let idx: number = 1;

  if (user.name !== undefined) {
    columns.push(`name`);
    placeholders.push(`$${idx++}`);
    values.push(user.name);
  }

  if (user.email !== undefined) {
    columns.push(`email`);
    placeholders.push(`$${idx++}`);
    values.push(user.email);
  }

  if (user.avatarUrl !== undefined) {
    columns.push(`avatar_url`);
    placeholders.push(`$${idx++}`);
    values.push(user.avatarUrl);
  }

  if (user.bio !== undefined) {
    columns.push(`bio`);
    placeholders.push(`$${idx++}`);
    values.push(user.bio);
  }

  if (user.hashedRefreshToken !== undefined) {
    columns.push(`refresh_token`);
    placeholders.push(`$${idx++}`);
    values.push(user.hashedRefreshToken);
  }

  columns.push(`email_verified_at`);
  placeholders.push(`NOW()`);

  const query = `
  INSERT INTO users(${columns.join(', ')})
  VALUES (${placeholders.join(', ')})
  ON CONFLICT (email)
  DO UPDATE SET
  refresh_token = EXCLUDED.refresh_token,
  email_verified_at = COALESCE(users.email_verified_at, NOW())
  ${USER_RETURNING}
  `;

  return { query, values };
}

export function createPasswordUserQuery(user: CreatePasswordUserInput): {
  query: string;
  values: unknown[];
} {
  return {
    query: `
      INSERT INTO users (name, email, username, password_hash)
      VALUES ($1, $2, $3, $4)
      ${USER_RETURNING}
    `,
    values: [user.name, user.email, user.username, user.passwordHash],
  };
}
