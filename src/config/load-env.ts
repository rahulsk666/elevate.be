import { existsSync } from 'fs';
import { resolve } from 'path';
import * as dotenv from 'dotenv';

function loadFile(fileName: string): void {
  const filePath = resolve(process.cwd(), fileName);
  if (!existsSync(filePath)) {
    return;
  }
  dotenv.config({ path: filePath, override: false, quiet: true });
}

export function getEnvFilePaths(): string[] {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (nodeEnv === 'test') {
    return ['.env.test'];
  }
  if (nodeEnv === 'production') {
    return ['.env.production', '.env'];
  }
  return [`.env.${nodeEnv}`, '.env.local', '.env'];
}

export function loadEnv(): void {
  for (const fileName of getEnvFilePaths()) {
    loadFile(fileName);
  }
}
