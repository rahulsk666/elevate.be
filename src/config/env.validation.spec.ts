import { envValidationSchema } from './env.validation';

describe('env validation', () => {
  const validEnv = {
    FRONTEND_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    JWT_SECRET: 'access',
    REFRESH_JWT_SECRET: 'refresh',
  };

  it('fails when DATABASE_URL is missing', () => {
    const withoutDatabaseUrl = {
      FRONTEND_URL: validEnv.FRONTEND_URL,
      JWT_SECRET: validEnv.JWT_SECRET,
      REFRESH_JWT_SECRET: validEnv.REFRESH_JWT_SECRET,
    };
    const { error } = envValidationSchema.validate(withoutDatabaseUrl);
    expect(error).toBeDefined();
  });

  it('fails when JWT secrets are missing', () => {
    const { error } = envValidationSchema.validate({
      FRONTEND_URL: validEnv.FRONTEND_URL,
      DATABASE_URL: validEnv.DATABASE_URL,
    });
    expect(error).toBeDefined();
  });

  it('accepts a complete local configuration', () => {
    const { error } = envValidationSchema.validate(validEnv);
    expect(error).toBeUndefined();
  });
});
