const courseSelect = `
    SELECT id,
    title,
    subtitle,
    description, 
    status,
    created_by AS "createdBy",
    thumbnail_url AS "thumbnailUrl",
    created_at AS "createdAt",
    updated_at AS "updatedAt"
    FROM courses
`;

export function selectCourseByConditionQuery(
  condition: Record<string, any> = {},
): {
  query: string;
  values: unknown[];
} {
  const keys = Object.keys(condition);

  if (keys.length === 0) {
    return { query: courseSelect, values: [] };
  }

  const whereClauses = keys.map((key, index) => `${key} = $${index + 1}`);
  const values = Object.values(condition);

  const query = `
    ${courseSelect}
    WHERE ${whereClauses.join(' AND ')};
  `;
  return { query, values };
}

export function selectCoursesByOwnerQuery(userId: string): {
  query: string;
  values: unknown[];
} {
  return {
    query: `${courseSelect} WHERE created_by = $1`,
    values: [userId],
  };
}

export function selectCourseByIdQuery(id: string): {
  query: string;
  values: unknown[];
} {
  const query = `
    ${courseSelect}
    WHERE id = $1;
  `;
  const values = [id];
  return { query, values };
}

export function selectCourseByTitleQuery(
  title: string,
  userId: string,
): {
  query: string;
  values: unknown[];
} {
  const query = `
    ${courseSelect}
    WHERE created_by = $1 AND title ILIKE $2;
  `;
  const titleString = title ? `%${title}%` : '%%';
  const values = [userId, titleString];
  return { query, values };
}
