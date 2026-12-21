export const EMBEDDING_DIMENSIONS = 768;

export function toVectorLiteral(values: number[]): string {
  if (values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Embedding must have ${EMBEDDING_DIMENSIONS} dimensions`);
  }
  return `[${values.join(',')}]`;
}

export function chunkContent(
  title: string,
  description?: string | null,
): string {
  return `${title} ${description ?? ''}`.trim();
}
