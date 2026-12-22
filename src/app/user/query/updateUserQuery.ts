import { UpdateUserDto } from '../dto/update-user.dto';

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

export function updateUserQuery(
  id: string,
  user: UpdateUserDto,
): {
  query: string;
  values: unknown[];
} {
  const columns: string[] = [];
  const values: unknown[] = [];
  let idx: number = 1;

  if (user.name !== undefined) {
    columns.push(`name = $${idx++}`);
    values.push(user.name);
  }

  if (user.email !== undefined) {
    columns.push(`email = $${idx++}`);
    values.push(user.email);
  }

  if (user.username !== undefined) {
    columns.push(`username = $${idx++}`);
    values.push(user.username);
  }

  if (user.avatarUrl !== undefined) {
    columns.push(`avatar_url = $${idx++}`);
    values.push(user.avatarUrl);
  }

  if (user.bio !== undefined) {
    columns.push(`bio = $${idx++}`);
    values.push(user.bio);
  }

  if (user.hashedRefreshToken !== undefined) {
    columns.push(`refresh_token = $${idx++}`);
    values.push(user.hashedRefreshToken);
  }

  columns.push(`updated_at = NOW()`);

  values.push(id);

  const query = `
  UPDATE users
    SET ${columns.join(', ')}
    WHERE id = $${idx}
    ${USER_RETURNING}
`;

  return { query, values };
}

export function markEmailVerifiedQuery(id: string): {
  query: string;
  values: unknown[];
} {
  return {
    query: `
      UPDATE users
      SET email_verified_at = NOW(),
          updated_at = NOW()
      WHERE id = $1
      ${USER_RETURNING}
    `,
    values: [id],
  };
}

export function updatePasswordHashQuery(
  id: string,
  passwordHash: string,
): {
  query: string;
  values: unknown[];
} {
  return {
    query: `
      UPDATE users
      SET password_hash = $1,
          refresh_token = NULL,
          updated_at = NOW()
      WHERE id = $2
      ${USER_RETURNING}
    `,
    values: [passwordHash, id],
  };
}
