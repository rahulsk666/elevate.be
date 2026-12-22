import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { LLM_PROVIDER } from '../src/app/ai/llm-provider';
import {
  MAIL_SENDER,
  SendLinkEmailInput,
} from '../src/app/auth/mail/mail-sender';
import { DatabaseService } from '../src/database/database.service';

type TokenBody = {
  accessToken: string;
  refreshToken: string;
  user: { email: string; username?: string | null };
};

describe('Password auth (e2e)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  const sentMail: Array<SendLinkEmailInput & { purpose: string }> = [];

  function httpServer(): App {
    return app.getHttpServer() as App;
  }

  function latestToken(purpose: string): string {
    const match = [...sentMail]
      .reverse()
      .find((item) => item.purpose === purpose);
    if (!match) {
      throw new Error(`No ${purpose} email was sent`);
    }
    const token = new URL(match.url).searchParams.get('token');
    if (!token) {
      throw new Error(`No token in ${purpose} email`);
    }
    return token;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MAIL_SENDER)
      .useValue({
        sendVerificationEmail: (input: SendLinkEmailInput) => {
          sentMail.push({ ...input, purpose: 'email_verify' });
          return Promise.resolve();
        },
        sendPasswordResetEmail: (input: SendLinkEmailInput) => {
          sentMail.push({ ...input, purpose: 'password_reset' });
          return Promise.resolve();
        },
      })
      .overrideProvider(LLM_PROVIDER)
      .useValue({
        generateJson: jest.fn(),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    db = app.get(DatabaseService);
    await db.runQuery(
      'TRUNCATE auth_tokens, course_enrollments, quiz_attempts, quiz_questions, quizzes, document_chunks, lesson_progress, ai_generations, job_target_skills, job_targets, learner_skills, learner_profiles, roadmap_lesson, course_roadmap, lessons, roadmaps, courses, users CASCADE',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('signs up, blocks login until email verification, then logs in by username or email', async () => {
    const signup = await request(httpServer())
      .post('/api/auth/signup')
      .send({
        name: 'Ada Lovelace',
        username: 'ada_lovelace',
        email: 'ada@example.com',
        password: 'correct-horse',
      })
      .expect(201);

    expect(signup.body).toEqual({
      message: 'Check your email to verify your account',
      email: 'ada@example.com',
    });
    expect(signup.body).not.toHaveProperty('accessToken');

    await request(httpServer())
      .post('/api/auth/login')
      .send({ identifier: 'ada@example.com', password: 'correct-horse' })
      .expect(403);

    await request(httpServer())
      .post('/api/auth/verify-email')
      .send({ token: latestToken('email_verify') })
      .expect(200);

    const usernameLogin = await request(httpServer())
      .post('/api/auth/login')
      .send({ identifier: 'ada_lovelace', password: 'correct-horse' })
      .expect(200);
    const usernameBody = usernameLogin.body as TokenBody;
    expect(usernameBody.accessToken).toBeDefined();
    expect(usernameBody.user).not.toHaveProperty('passwordHash');
    expect(usernameBody.user).not.toHaveProperty('password_hash');

    await request(httpServer())
      .post('/api/auth/login')
      .send({ identifier: 'ada@example.com', password: 'correct-horse' })
      .expect(200);
  });

  it('rejects a duplicate signup', async () => {
    await request(httpServer())
      .post('/api/auth/signup')
      .send({
        name: 'Ada Lovelace',
        username: 'ada_lovelace',
        email: 'ada@example.com',
        password: 'correct-horse',
      })
      .expect(409);
  });

  it('resets a verified password account and rejects the old password', async () => {
    await request(httpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'ada@example.com' })
      .expect(200)
      .expect({ message: 'If an account exists, a reset email was sent' });

    await request(httpServer())
      .post('/api/auth/reset-password')
      .send({
        token: latestToken('password_reset'),
        password: 'new-correct-horse',
      })
      .expect(200)
      .expect({ message: 'Password updated' });

    await request(httpServer())
      .post('/api/auth/login')
      .send({ identifier: 'ada@example.com', password: 'correct-horse' })
      .expect(401);

    await request(httpServer())
      .post('/api/auth/login')
      .send({ identifier: 'ada@example.com', password: 'new-correct-horse' })
      .expect(200);
  });

  it('returns a generic forgot-password response for unknown accounts', async () => {
    const before = sentMail.length;
    await request(httpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'missing@example.com' })
      .expect(200)
      .expect({ message: 'If an account exists, a reset email was sent' });
    expect(sentMail.length).toBe(before);
  });
});
