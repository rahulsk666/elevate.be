const roadmapSelect = `
  SELECT id,
    title,
    subtitle,
    description, 
    roadmap_status AS "roadmapStatus",
    created_by AS "createdBy",
    created_at AS "createdAt",
    updated_at AS "updatedAt"
    FROM roadmaps
`;

export function selectAllRoadmap(userId: string): {
  query: string;
  values: unknown[];
} {
  return {
    query: `${roadmapSelect} WHERE created_by = $1`,
    values: [userId],
  };
}

export function selectRoadmapById(id: string): {
  query: string;
  values: unknown[];
} {
  const query = `
  ${roadmapSelect}
    WHERE id = $1;
    `;
  const values = [id];
  return { query, values };
}

export function selectRoadmapByTitle(
  title: string,
  userId: string,
): {
  query: string;
  values: unknown[];
} {
  const query = `
  ${roadmapSelect}
    WHERE created_by = $1
      AND (
        $2 = ''
        OR search_vector @@ plainto_tsquery('english', $2)
      );
    `;
  const values = [userId, title.trim()];
  return { query, values };
}

export function selectRoadmapByCourseId(
  course_id: string,
  userId: string,
): {
  query: string;
  values: unknown[];
} {
  const query = `
  SELECT 
    r.id,
    r.title,
    r.subtitle,
    r.description, 
    r.roadmap_status AS "roadmapStatus",
    r.created_by AS "createdBy",
    r.created_at AS "createdAt",
    r.updated_at AS "updatedAt"
    FROM course_roadmap cr
    INNER JOIN roadmaps r ON r.id = cr.roadmap_id
    WHERE cr.course_id = $1 AND r.created_by = $2
    ORDER BY cr.roadmap_order ASC;
    `;

  const values = [course_id, userId];
  return { query, values };
}

export function selectRoadmapsByCourseId(course_id: string): {
  query: string;
  values: unknown[];
} {
  const query = `
  SELECT 
    r.id,
    r.title,
    r.subtitle,
    r.description, 
    r.roadmap_status AS "roadmapStatus",
    r.created_by AS "createdBy",
    r.created_at AS "createdAt",
    r.updated_at AS "updatedAt"
    FROM course_roadmap cr
    INNER JOIN roadmaps r ON r.id = cr.roadmap_id
    WHERE cr.course_id = $1
    ORDER BY cr.roadmap_order ASC;
    `;

  return { query, values: [course_id] };
}
