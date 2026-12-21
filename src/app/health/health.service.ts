import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';

@Injectable()
export class HealthService {
  constructor(private readonly db: DatabaseService) {}

  async check() {
    await this.db.runQuery('SELECT 1');
    return { status: 'ok' };
  }
}
