import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/app/auth/auth.service';
import { LLM_PROVIDER } from '../src/app/ai/llm-provider';
import { DatabaseService } from '../src/database/database.service';

type IdBody = { id: string; title?: string; lessonType?: string };

const plannerDraft = {
  course: {
    title: 'Generated Nest Course',
    description: 'A generated plan',
  },
  roadmaps: [
    {
      title: 'Week 1',
      lessons: [
        {
          title: 'Read providers',
          lessonType: 'note',
          description: 'Study Nest providers',
        },
      ],
    },
  ],
};

describe('Elevate API (e2e)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let jwtService: JwtService;
  let userA: { id: string; token: string };
  let userB: { id: string; token: string };

  function httpServer(): App {
    return app.getHttpServer() as App;
  }

  async function createUser(email: string) {
    const result = await db.runQuery<{ id: string }>(
      `INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id`,
      [email.split('@')[0], email],
    );
    const id = result.rows[0].id;
    const token = await jwtService.signAsync({ id });
    return { id, token };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        AppModule,
        JwtModule.register({ secret: process.env.JWT_SECRET }),
      ],
    })
      .overrideProvider(AuthService)
      .useValue({
        googleLogin: jest.fn().mockResolvedValue({ ok: true }),
        githubLogin: jest.fn().mockResolvedValue({ ok: true }),
        refreshToken: jest.fn(),
        signOut: jest.fn(),
      })
      .overrideProvider(LLM_PROVIDER)
      .useValue({
        generateJson: jest.fn((prompt: string) => {
          if (prompt.includes('Suggest course drafts')) {
            return JSON.stringify({
              drafts: [
                {
                  title: 'NestJS Auth Deep Dive',
                  description: 'Fill the auth gap',
                },
              ],
            });
          }
          if (prompt.includes('Extract canonical skills')) {
            return JSON.stringify({
              skills: [
                { slug: 'nestjs', name: 'NestJS', requirement: 'must' },
                { slug: 'typescript', name: 'TypeScript', requirement: 'must' },
                { slug: 'docker', name: 'Docker', requirement: 'nice' },
              ],
            });
          }
          if (prompt.includes('Answer only from the cited sources')) {
            return JSON.stringify({
              answer: 'Providers wire Nest dependencies.',
              citations: [],
            });
          }
          return JSON.stringify(plannerDraft);
        }),
        embed: jest.fn(() =>
          Promise.resolve(Array.from({ length: 768 }, () => 0.01)),
        ),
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
    jwtService = app.get(JwtService);

    await db.runQuery(
      'TRUNCATE document_chunks, lesson_progress, ai_generations, job_target_skills, job_targets, learner_skills, learner_profiles, roadmap_lesson, course_roadmap, lessons, roadmaps, courses, users CASCADE',
    );
    userA = await createUser('usera@example.com');
    userB = await createUser('userb@example.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it('exposes a public health check', async () => {
    await request(httpServer()).get('/api/health').expect(200).expect({
      status: 'ok',
    });
  });

  it('rejects unauthenticated access to protected routes', async () => {
    await request(httpServer()).get('/api/course').expect(401);
  });

  it('keeps OAuth login routes public', async () => {
    await request(httpServer())
      .post('/api/auth/google/login')
      .send({ code: 'public-route-check' })
      .expect(201);
  });

  it('creates a course, roadmap, and note lesson without a video', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Manual Course' })
      .expect(201);
    const courseBody = course.body as IdBody;

    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Week 1', course_id: courseBody.id })
      .expect(201);
    const roadmapBody = roadmap.body as IdBody;

    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Notes',
        lessonType: 'note',
        description: 'Read chapter 1',
        roadmap_id: roadmapBody.id,
      })
      .expect(201);
    const lessonBody = lesson.body as IdBody;

    const fetched = await request(httpServer())
      .get(`/api/lesson/${lessonBody.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const fetchedBody = fetched.body as IdBody;

    expect(fetchedBody.title).toBe('Notes');
    expect(fetchedBody.lessonType).toBe('note');
  });

  it('does not treat roadmap as a lesson id', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Route Course' })
      .expect(201);
    const courseBody = course.body as IdBody;

    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Route Roadmap', course_id: courseBody.id })
      .expect(201);
    const roadmapBody = roadmap.body as IdBody;

    await request(httpServer())
      .get(`/api/lesson/roadmap/${roadmapBody.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
  });

  it('prevents user A from reading user B resources', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Private Course' })
      .expect(201);
    const courseBody = course.body as IdBody;

    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Private Roadmap', course_id: courseBody.id })
      .expect(201);
    const roadmapBody = roadmap.body as IdBody;

    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        title: 'Private note',
        lessonType: 'note',
        roadmap_id: roadmapBody.id,
      })
      .expect(201);
    const lessonBody = lesson.body as IdBody;

    const list = await request(httpServer())
      .get('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const courses = list.body as IdBody[];
    expect(courses.find((item) => item.id === courseBody.id)).toBeUndefined();

    await request(httpServer())
      .get(`/api/course/${courseBody.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(404);

    await request(httpServer())
      .get(`/api/roadmap/${roadmapBody.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(404);

    await request(httpServer())
      .get(`/api/lesson/${lessonBody.id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(404);
  });

  it('lists canonical skills for the current user', async () => {
    const response = await request(httpServer())
      .get('/api/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const skills = response.body as Array<{ slug: string }>;
    expect(skills.map((skill) => skill.slug)).toEqual(
      expect.arrayContaining(['typescript', 'nestjs', 'postgresql']),
    );
  });

  it('keeps learner profile and skills owner-scoped', async () => {
    await request(httpServer())
      .put('/api/learner/profile')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        headline: 'Backend learner',
        targetRole: 'AI Product Engineer',
        weeklyHours: 8,
      })
      .expect(200);

    await request(httpServer())
      .put('/api/learner/profile')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        headline: 'Other learner',
        targetRole: 'FDE',
        weeklyHours: 4,
      })
      .expect(200);

    const profileA = await request(httpServer())
      .get('/api/learner/profile')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const profileB = await request(httpServer())
      .get('/api/learner/profile')
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);

    expect((profileA.body as { headline: string }).headline).toBe(
      'Backend learner',
    );
    expect((profileB.body as { headline: string }).headline).toBe(
      'Other learner',
    );

    const catalog = await request(httpServer())
      .get('/api/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const skillId = (catalog.body as Array<{ id: string; slug: string }>).find(
      (skill) => skill.slug === 'typescript',
    )?.id;
    expect(skillId).toBeDefined();

    await request(httpServer())
      .put('/api/learner/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        skills: [{ skillId, proficiency: 'have' }],
      })
      .expect(200);

    const skillsA = await request(httpServer())
      .get('/api/learner/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const skillsB = await request(httpServer())
      .get('/api/learner/skills')
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);

    expect(skillsA.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slug: 'typescript', proficiency: 'have' }),
      ]),
    );
    expect(skillsB.body).toEqual([]);
  });

  it('generates a planner preview without writing course rows', async () => {
    const before = await db.runQuery<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM courses',
    );

    const generated = await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'Learn NestJS' })
      .expect(201);
    const body = generated.body as {
      generationId: string;
      status: string;
      draft: { course: { title: string } };
    };

    expect(body.status).toBe('succeeded');
    expect(body.draft.course.title).toBe('Generated Nest Course');

    const after = await db.runQuery<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM courses',
    );
    expect(after.rows[0].count).toBe(before.rows[0].count);
  });

  it('stores invalid planner JSON as failed', async () => {
    const llm = app.get<{ generateJson: jest.Mock }>(LLM_PROVIDER);
    llm.generateJson.mockResolvedValueOnce('{"course":{}}');

    await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'Broken plan' })
      .expect(422);

    const failed = await db.runQuery<{ status: string }>(
      `SELECT status FROM ai_generations WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userA.id],
    );
    expect(failed.rows[0].status).toBe('failed');
  });

  it('confirms a planner draft and stays idempotent', async () => {
    const generated = await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'Confirm NestJS' })
      .expect(201);
    const generationId = (generated.body as { generationId: string })
      .generationId;

    const confirmed = await request(httpServer())
      .post('/api/planner/confirm')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ generationId, draft: plannerDraft })
      .expect(201);
    const confirmedBody = confirmed.body as {
      courseId: string;
      status: string;
    };
    expect(confirmedBody.status).toBe('confirmed');

    const course = await request(httpServer())
      .get(`/api/course/${confirmedBody.courseId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect((course.body as IdBody).title).toBe('Generated Nest Course');

    const again = await request(httpServer())
      .post('/api/planner/confirm')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ generationId, draft: plannerDraft })
      .expect(201);
    expect((again.body as { courseId: string }).courseId).toBe(
      confirmedBody.courseId,
    );
  });

  it('prevents user B from confirming user A planner generation', async () => {
    const generated = await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'Private plan' })
      .expect(201);
    const generationId = (generated.body as { generationId: string })
      .generationId;

    await request(httpServer())
      .post('/api/planner/confirm')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        generationId,
        draft: {
          ...plannerDraft,
          course: { ...plannerDraft.course, title: 'Stolen Course' },
        },
      })
      .expect(404);
  });

  it('returns library course matches before generated drafts', async () => {
    await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'NestJS Library Course' })
      .expect(201);

    const response = await request(httpServer())
      .post('/api/suggestions/courses')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'NestJS' })
      .expect(201);
    const body = response.body as {
      libraryMatches: Array<{ title: string }>;
      generatedDrafts: Array<{ title: string }>;
    };

    expect(body.libraryMatches.map((course) => course.title)).toEqual(
      expect.arrayContaining(['NestJS Library Course']),
    );
    expect(body.generatedDrafts[0].title).toBe('NestJS Auth Deep Dive');
  });

  it('extracts canonical skills and marks must-have gaps', async () => {
    const catalog = await request(httpServer())
      .get('/api/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const nest = (catalog.body as Array<{ id: string; slug: string }>).find(
      (skill) => skill.slug === 'nestjs',
    );
    const typescript = (
      catalog.body as Array<{ id: string; slug: string }>
    ).find((skill) => skill.slug === 'typescript');
    expect(nest?.id).toBeDefined();
    expect(typescript?.id).toBeDefined();

    await request(httpServer())
      .put('/api/learner/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        skills: [
          { skillId: nest?.id, proficiency: 'have' },
          { skillId: typescript?.id, proficiency: 'partial' },
        ],
      })
      .expect(200);

    const response = await request(httpServer())
      .post('/api/career/targets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Backend Engineer',
        jdText: 'Must know NestJS and TypeScript. Docker is nice.',
      })
      .expect(201);
    const body = response.body as {
      jobTargetId: string;
      gapReport: Array<{
        slug: string;
        requirement: string;
        proficiency: string;
      }>;
    };

    expect(body.gapReport).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          slug: 'nestjs',
          requirement: 'must',
          proficiency: 'have',
        }),
        expect.objectContaining({
          slug: 'typescript',
          requirement: 'must',
          proficiency: 'partial',
        }),
        expect.objectContaining({
          slug: 'docker',
          requirement: 'nice',
          proficiency: 'missing',
        }),
      ]),
    );

    await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ jobTargetId: body.jobTargetId })
      .expect(201);
  });

  it('finds lessons by description with owner-scoped full-text search', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Search Course' })
      .expect(201);
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Search Roadmap',
        course_id: (course.body as IdBody).id,
      })
      .expect(201);
    await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Week notes',
        lessonType: 'note',
        description: 'Dependency injection providers',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(201);

    const ownerHits = await request(httpServer())
      .get('/api/lesson/search')
      .query({ title: 'injection' })
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect(
      (ownerHits.body as Array<{ title: string }>).map(
        (lesson) => lesson.title,
      ),
    ).toEqual(expect.arrayContaining(['Week notes']));

    const otherHits = await request(httpServer())
      .get('/api/lesson/search')
      .query({ title: 'injection' })
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);
    expect(otherHits.body).toEqual([]);
  });

  it('returns hybrid search hits only for the current user', async () => {
    const response = await request(httpServer())
      .post('/api/search')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ query: 'injection' })
      .expect(201);
    const body = response.body as {
      results: Array<{ title: string }>;
    };
    expect(body.results.map((hit) => hit.title)).toEqual(
      expect.arrayContaining(['Week notes']),
    );

    const other = await request(httpServer())
      .post('/api/search')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ query: 'injection' })
      .expect(201);
    expect(
      (other.body as { results: Array<{ title: string }> }).results.map(
        (hit) => hit.title,
      ),
    ).not.toEqual(expect.arrayContaining(['Week notes']));
  });

  it('rejects tutor answers when retrieval returns no owned sources', async () => {
    const userC = await createUser('userc@example.com');
    await request(httpServer())
      .post('/api/tutor/ask')
      .set('Authorization', `Bearer ${userC.token}`)
      .send({ question: 'What is dependency injection?' })
      .expect(422);
  });

  it('returns 400 for invalid DTOs', async () => {
    await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({})
      .expect(400);
  });
});
