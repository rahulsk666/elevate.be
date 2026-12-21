const lessonSelect = `
  SELECT id,
    title,
    description, 
    url,
    lesson_type AS "lessonType",
    created_by AS "createdBy",
    created_at AS "createdAt",
    updated_at AS "updatedAt"
    FROM lessons
`;

export function selectAllLessons(userId: string): {
  query: string;
  values: unknown[];
} {
  return {
    query: `${lessonSelect} WHERE created_by = $1`,
    values: [userId],
  };
}

export function selectLessonById(id: string): {
  query: string;
  values: unknown[];
} {
  const query = `
  ${lessonSelect}
    WHERE id = $1;
    `;
  const values = [id];
  return { query, values };
}

export function selectLessonByTitle(
  title: string,
  userId: string,
): {
  query: string;
  values: unknown[];
} {
  const query = `
  ${lessonSelect}
    WHERE created_by = $1
      AND (
        $2 = ''
        OR search_vector @@ plainto_tsquery('english', $2)
      );
    `;
  const values = [userId, title.trim()];
  return { query, values };
}

export function selectLessonByRoadmap(
  roadmap_id: string,
  userId: string,
): {
  query: string;
  values: unknown[];
} {
  const query = `
  SELECT 
    l.id,
    l.title,
    l.description, 
    l.url,
    l.lesson_type AS "lessonType",
    l.created_by AS "createdBy",
    l.created_at AS "createdAt",
    l.updated_at AS "updatedAt"
    FROM roadmap_lesson rl
    INNER JOIN lessons l ON l.id = rl.lesson_id
    WHERE rl.roadmap_id = $1 AND l.created_by = $2
    ORDER BY rl.lesson_order ASC;
    `;
  const values = [roadmap_id, userId];
  return { query, values };
}

export function selectLessonsByRoadmapId(roadmap_id: string): {
  query: string;
  values: unknown[];
} {
  const query = `
  SELECT 
    l.id,
    l.title,
    l.description, 
    l.url,
    l.lesson_type AS "lessonType",
    l.created_by AS "createdBy",
    l.created_at AS "createdAt",
    l.updated_at AS "updatedAt"
    FROM roadmap_lesson rl
    INNER JOIN lessons l ON l.id = rl.lesson_id
    WHERE rl.roadmap_id = $1
    ORDER BY rl.lesson_order ASC;
    `;
  return { query, values: [roadmap_id] };
}
