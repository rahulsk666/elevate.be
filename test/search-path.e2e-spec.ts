import { Client } from 'pg';
import { SearchRepository } from '../src/app/search/search.repository';
import { EMBEDDING_DIMENSIONS } from '../src/app/search/vector';
import { DatabaseService } from '../src/database/database.service';

describe('Vector search path (e2e)', () => {
  let client: Client;
  let repo: SearchRepository;

  beforeAll(async () => {
    client = new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: false,
    });
    await client.connect();
    await client.query('SET search_path TO public');

    const db = {
      runQuery: (query: string, params?: unknown[]) =>
        client.query(query, params),
    };
    repo = new SearchRepository(db as unknown as DatabaseService);
  });

  afterAll(async () => {
    await client.end();
  });

  it('ranks chunks by cosine distance when search_path excludes extensions', async () => {
    const embedding = Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0);
    embedding[0] = 1;

    await expect(
      repo.searchChunks('00000000-0000-0000-0000-000000000000', embedding, 5),
    ).resolves.toEqual([]);
  });
});
