import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/app/auth/auth.service';
import { LLM_PROVIDER } from '../src/app/ai/llm-provider';
import { RESUME_PARSER } from '../src/app/career/resume.parser';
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
      .overrideProvider(RESUME_PARSER)
      .useValue({
        parsePdf: jest
          .fn()
          .mockResolvedValue('Experienced with NestJS and TypeScript'),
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
          if (prompt.includes('from this resume')) {
            return JSON.stringify({
              bio: 'Backend engineer experienced with NestJS and TypeScript.',
              currentRole: 'Backend Engineer',
              skills: [
                { slug: 'nestjs', name: 'NestJS', requirement: 'must' },
                { slug: 'typescript', name: 'TypeScript', requirement: 'must' },
                { slug: 'docker', name: 'Docker', requirement: 'nice' },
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
          if (prompt.includes('multiple-choice quiz')) {
            return JSON.stringify({
              questions: [
                {
                  prompt: 'What wires Nest dependencies?',
                  choices: ['Providers', 'CSS', 'HTML', 'DNS'],
                  correctIndex: 0,
                  explanation: 'Providers wire Nest dependencies.',
                },
              ],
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
      'TRUNCATE auth_tokens, course_enrollments, quiz_attempts, quiz_questions, quizzes, document_chunks, lesson_progress, ai_generations, job_target_skills, job_targets, learner_skills, learner_profiles, roadmap_lesson, course_roadmap, lessons, roadmaps, courses, users CASCADE',
    );
    await db.runQuery(
      `DELETE FROM skills WHERE slug NOT IN ('typescript', 'nestjs', 'postgresql', 'rest-apis', 'system-design', 'testing', 'docker', 'git')`,
    );
    userA = await createUser('usera@example.com');
    userB = await createUser('userb@example.com');
  });

  afterAll(async () => {
    await db.runQuery(
      `DELETE FROM skills WHERE slug NOT IN ('typescript', 'nestjs', 'postgresql', 'rest-apis', 'system-design', 'testing', 'docker', 'git')`,
    );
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

  it('creates a catalog skill from a custom name', async () => {
    const created = await request(httpServer())
      .post('/api/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'React' })
      .expect(201);
    expect(created.body).toEqual(
      expect.objectContaining({ slug: 'react', name: 'React' }),
    );

    const again = await request(httpServer())
      .post('/api/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'react' })
      .expect(201);
    expect((again.body as { id: string }).id).toBe(
      (created.body as { id: string }).id,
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

  it('creates a YouTube video lesson and rejects non-YouTube video URLs', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Video Course' })
      .expect(201);
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Video Roadmap',
        course_id: (course.body as IdBody).id,
      })
      .expect(201);

    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Watch providers',
        lessonType: 'video',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(201);
    expect((lesson.body as IdBody).lessonType).toBe('video');

    await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Bad video',
        lessonType: 'video',
        url: 'https://example.com/video',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(400);
  });

  it('rejects attaching a roadmap or lesson to another user parent', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Owner Course' })
      .expect(201);
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        title: 'Owner Roadmap',
        course_id: (course.body as IdBody).id,
      })
      .expect(201);

    await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Stolen Roadmap',
        course_id: (course.body as IdBody).id,
      })
      .expect(404);

    await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Stolen lesson',
        lessonType: 'note',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(404);
  });

  it('reorders roadmaps and lessons for the owner', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Order Course' })
      .expect(201);
    const courseId = (course.body as IdBody).id;
    const firstRoadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'First', course_id: courseId })
      .expect(201);
    const secondRoadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Second', course_id: courseId })
      .expect(201);

    const reorderedRoadmaps = await request(httpServer())
      .patch(`/api/roadmap/course/${courseId}/order`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        roadmapIds: [
          (secondRoadmap.body as IdBody).id,
          (firstRoadmap.body as IdBody).id,
        ],
      })
      .expect(200);
    expect(
      (reorderedRoadmaps.body as Array<{ title: string }>).map(
        (item) => item.title,
      ),
    ).toEqual(['Second', 'First']);

    const roadmapId = (firstRoadmap.body as IdBody).id;
    const firstLesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Lesson A', lessonType: 'note', roadmap_id: roadmapId })
      .expect(201);
    const secondLesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Lesson B', lessonType: 'note', roadmap_id: roadmapId })
      .expect(201);

    const reorderedLessons = await request(httpServer())
      .patch(`/api/lesson/roadmap/${roadmapId}/order`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        lessonIds: [
          (secondLesson.body as IdBody).id,
          (firstLesson.body as IdBody).id,
        ],
      })
      .expect(200);
    expect(
      (reorderedLessons.body as Array<{ title: string }>).map(
        (item) => item.title,
      ),
    ).toEqual(['Lesson B', 'Lesson A']);
  });

  it('tracks lesson progress and rolls it up to the course', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Progress Course' })
      .expect(201);
    const courseId = (course.body as IdBody).id;
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Progress Roadmap', course_id: courseId })
      .expect(201);
    const roadmapId = (roadmap.body as IdBody).id;
    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Progress lesson',
        lessonType: 'note',
        roadmap_id: roadmapId,
      })
      .expect(201);
    const lessonId = (lesson.body as IdBody).id;

    const initial = await request(httpServer())
      .get(`/api/progress/lesson/${lessonId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect((initial.body as { status: string }).status).toBe('not_started');

    await request(httpServer())
      .put(`/api/progress/lesson/${lessonId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ status: 'completed' })
      .expect(200);

    const courseProgress = await request(httpServer())
      .get(`/api/progress/course/${courseId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect(courseProgress.body).toEqual(
      expect.objectContaining({
        totalLessons: 1,
        completedLessons: 1,
        percentComplete: 100,
      }),
    );

    await request(httpServer())
      .get(`/api/progress/lesson/${lessonId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);
  });

  it('confirms a planner draft that includes a YouTube lesson', async () => {
    const generated = await request(httpServer())
      .post('/api/planner/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ goal: 'Watch NestJS' })
      .expect(201);
    const generationId = (generated.body as { generationId: string })
      .generationId;
    const videoDraft = {
      course: { title: 'Generated Video Course' },
      roadmaps: [
        {
          title: 'Week 1',
          lessons: [
            {
              title: 'Watch providers',
              lessonType: 'video',
              url: 'https://youtu.be/dQw4w9WgXcQ',
            },
          ],
        },
      ],
    };

    const confirmed = await request(httpServer())
      .post('/api/planner/confirm')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ generationId, draft: videoDraft })
      .expect(201);
    const courseId = (confirmed.body as { courseId: string }).courseId;
    const roadmaps = await request(httpServer())
      .get(`/api/roadmap/course/${courseId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const lessons = await request(httpServer())
      .get(`/api/lesson/roadmap/${(roadmaps.body as IdBody[])[0].id}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect((lessons.body as IdBody[])[0].lessonType).toBe('video');
  });

  it('generates, takes, and scores a lesson quiz', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Quiz Course' })
      .expect(201);
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Quiz Roadmap',
        course_id: (course.body as IdBody).id,
      })
      .expect(201);
    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Providers lesson',
        lessonType: 'note',
        description: 'Providers wire Nest dependencies for injection.',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(201);

    const generated = await request(httpServer())
      .post('/api/quiz/generate')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ lessonId: (lesson.body as IdBody).id })
      .expect(201);
    const quiz = generated.body as {
      id: string;
      questions: Array<{ choices: string[]; correctIndex?: number }>;
    };
    expect(quiz.questions[0].correctIndex).toBeUndefined();

    const attempt = await request(httpServer())
      .post(`/api/quiz/${quiz.id}/attempt`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ answers: [0] })
      .expect(201);
    expect(attempt.body).toEqual(
      expect.objectContaining({ score: 1, total: 1 }),
    );

    await request(httpServer())
      .get(`/api/quiz/${quiz.id}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);
  });

  it('lets another user enroll in a published course and track progress', async () => {
    const course = await request(httpServer())
      .post('/api/course')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Public Course' })
      .expect(201);
    const courseId = (course.body as IdBody).id;
    const roadmap = await request(httpServer())
      .post('/api/roadmap')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Public Roadmap', course_id: courseId })
      .expect(201);
    const lesson = await request(httpServer())
      .post('/api/lesson')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Public lesson',
        lessonType: 'note',
        description: 'Shared lesson notes for enrolled learners.',
        roadmap_id: (roadmap.body as IdBody).id,
      })
      .expect(201);
    const lessonId = (lesson.body as IdBody).id;

    await request(httpServer())
      .get(`/api/course/${courseId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);

    await request(httpServer())
      .post(`/api/course/${courseId}/publish`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(201);

    const catalog = await request(httpServer())
      .get('/api/catalog/courses')
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);
    expect(
      (catalog.body as Array<{ id: string }>).map((item) => item.id),
    ).toEqual(expect.arrayContaining([courseId]));

    await request(httpServer())
      .post(`/api/course/${courseId}/enroll`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(201);

    await request(httpServer())
      .get(`/api/course/${courseId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(200);

    await request(httpServer())
      .put(`/api/progress/lesson/${lessonId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ status: 'completed' })
      .expect(200);

    await request(httpServer())
      .patch(`/api/course/${courseId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Hacked' })
      .expect(403);
  });

  it('returns dashboard analytics for the current user', async () => {
    const response = await request(httpServer())
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    const dashboard = response.body as {
      courseCount: number;
      completion: { percentComplete: number };
    };
    expect(typeof dashboard.courseCount).toBe('number');
    expect(typeof dashboard.completion.percentComplete).toBe('number');

    await request(httpServer())
      .get('/api/analytics/quiz-suggestions')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
  });

  it('lists job targets and parses a resume for skill mapping', async () => {
    const created = await request(httpServer())
      .post('/api/career/targets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Resume Gap Role',
        jdText: 'Must know NestJS and TypeScript. Docker is nice.',
      })
      .expect(201);
    const jobTargetId = (created.body as { jobTargetId: string }).jobTargetId;

    const list = await request(httpServer())
      .get('/api/career/targets')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect((list.body as Array<{ id: string }>).map((item) => item.id)).toEqual(
      expect.arrayContaining([jobTargetId]),
    );

    await request(httpServer())
      .get(`/api/career/targets/${jobTargetId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);

    await request(httpServer())
      .get(`/api/career/targets/${jobTargetId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .expect(404);

    const parsed = await request(httpServer())
      .post('/api/career/resume')
      .set('Authorization', `Bearer ${userA.token}`)
      .field('jobTargetId', jobTargetId)
      .attach('file', Buffer.from('%PDF-1.4 resume'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    const parsedBody = parsed.body as {
      bio: string | null;
      currentRole: string | null;
      skills: Array<{ slug: string }>;
      gapReport: Array<{ slug: string; proficiency: string }>;
    };
    expect(parsedBody.bio).toBe(
      'Backend engineer experienced with NestJS and TypeScript.',
    );
    expect(parsedBody.currentRole).toBe('Backend Engineer');
    expect(parsedBody.skills.map((skill) => skill.slug)).toEqual(
      expect.arrayContaining(['nestjs']),
    );
    expect(parsedBody.gapReport.map((skill) => skill.slug)).toEqual(
      expect.arrayContaining(['nestjs']),
    );

    const learnerSkills = await request(httpServer())
      .get('/api/learner/skills')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect(
      (learnerSkills.body as Array<{ slug: string }>).map(
        (skill) => skill.slug,
      ),
    ).toEqual(expect.arrayContaining(['nestjs']));
  });
});
