import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns ok when the database responds', async () => {
    const db = {
      runQuery: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
    };
    const service = new HealthService(db as never);
    await expect(service.check()).resolves.toEqual({ status: 'ok' });
    expect(db.runQuery).toHaveBeenCalledWith('SELECT 1');
  });
});
