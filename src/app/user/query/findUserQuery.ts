const PROFILE_COLUMNS = `
    id,
    name,
    email,
    username,
    avatar_url,
    bio,
    email_verified_at AS "emailVerifiedAt",
    (email_verified_at IS NOT NULL) AS "emailVerified",
    (password_hash IS NOT NULL) AS "hasPassword",
    created_at AS "createdAt",
    updated_at AS "updatedAt"`;

export function selectAllUsersQuery(): string {
  return `SELECT
    ${PROFILE_COLUMNS}
    FROM users`;
}

export function selectUserByConditionQuery(
  paramName: string,
  param: string,
): {
  query: string;
  values: unknown[];
} {
  const values: unknown[] = [];
  const query = `
    SELECT
    ${PROFILE_COLUMNS},
    refresh_token AS "hashedRefreshToken"
    FROM users
    WHERE ${paramName}=$1`;
  values.push(param);
  return { query, values };
}

export function selectPasswordUserByConditionQuery(
  paramName: string,
  param: string,
): {
  query: string;
  values: unknown[];
} {
  const values: unknown[] = [];
  const query = `
    SELECT
    ${PROFILE_COLUMNS},
    refresh_token AS "hashedRefreshToken",
    password_hash AS "passwordHash"
    FROM users
    WHERE ${paramName}=$1`;
  values.push(param);
  return { query, values };
}
