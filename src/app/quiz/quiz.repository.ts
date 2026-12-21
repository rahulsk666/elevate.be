import { Injectable } from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';

export type QuizRecord = {
  id: string;
  userId: string;
  lessonId: string | null;
  roadmapId: string | null;
  title: string;
  createdAt: string;
};

export type QuizQuestionRecord = {
  id: string;
  quizId: string;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string | null;
  questionOrder: number;
};

export type QuizAttemptRecord = {
  id: string;
  quizId: string;
  userId: string;
  answers: number[];
  score: number;
  total: number;
  createdAt: string;
};

@Injectable()
export class QuizRepository {
  constructor(private readonly db: DatabaseService) {}

  async createQuiz(params: {
    userId: string;
    lessonId?: string | null;
    roadmapId?: string | null;
    title: string;
  }): Promise<QuizRecord> {
    const result = await this.db.runQuery<QuizRecord>(
      `
        INSERT INTO quizzes (user_id, lesson_id, roadmap_id, title)
        VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          user_id AS "userId",
          lesson_id AS "lessonId",
          roadmap_id AS "roadmapId",
          title,
          created_at AS "createdAt"
      `,
      [
        params.userId,
        params.lessonId ?? null,
        params.roadmapId ?? null,
        params.title,
      ],
    );
    return result.rows[0];
  }

  async insertQuestions(
    quizId: string,
    questions: Array<{
      prompt: string;
      choices: string[];
      correctIndex: number;
      explanation?: string;
    }>,
  ): Promise<void> {
    for (const [index, question] of questions.entries()) {
      await this.db.runQuery(
        `
          INSERT INTO quiz_questions (
            quiz_id, prompt, choices, correct_index, explanation, question_order
          )
          VALUES ($1, $2, $3::jsonb, $4, $5, $6)
        `,
        [
          quizId,
          question.prompt,
          JSON.stringify(question.choices),
          question.correctIndex,
          question.explanation ?? null,
          index + 1,
        ],
      );
    }
  }

  async findQuiz(id: string): Promise<QuizRecord | null> {
    const result = await this.db.runQuery<QuizRecord>(
      `
        SELECT
          id,
          user_id AS "userId",
          lesson_id AS "lessonId",
          roadmap_id AS "roadmapId",
          title,
          created_at AS "createdAt"
        FROM quizzes
        WHERE id = $1
      `,
      [id],
    );
    return result.rows[0] ?? null;
  }

  async listQuestions(quizId: string): Promise<QuizQuestionRecord[]> {
    const result = await this.db.runQuery<QuizQuestionRecord>(
      `
        SELECT
          id,
          quiz_id AS "quizId",
          prompt,
          choices,
          correct_index AS "correctIndex",
          explanation,
          question_order AS "questionOrder"
        FROM quiz_questions
        WHERE quiz_id = $1
        ORDER BY question_order ASC
      `,
      [quizId],
    );
    return result.rows;
  }

  async listQuizzesForOwner(
    userId: string,
    lessonId?: string,
  ): Promise<QuizRecord[]> {
    const result = await this.db.runQuery<QuizRecord>(
      `
        SELECT
          id,
          user_id AS "userId",
          lesson_id AS "lessonId",
          roadmap_id AS "roadmapId",
          title,
          created_at AS "createdAt"
        FROM quizzes
        WHERE user_id = $1
          AND ($2::uuid IS NULL OR lesson_id = $2)
        ORDER BY created_at DESC
      `,
      [userId, lessonId ?? null],
    );
    return result.rows;
  }

  async createAttempt(params: {
    quizId: string;
    userId: string;
    answers: number[];
    score: number;
    total: number;
  }): Promise<QuizAttemptRecord> {
    const result = await this.db.runQuery<QuizAttemptRecord>(
      `
        INSERT INTO quiz_attempts (quiz_id, user_id, answers, score, total)
        VALUES ($1, $2, $3::jsonb, $4, $5)
        RETURNING
          id,
          quiz_id AS "quizId",
          user_id AS "userId",
          answers,
          score,
          total,
          created_at AS "createdAt"
      `,
      [
        params.quizId,
        params.userId,
        JSON.stringify(params.answers),
        params.score,
        params.total,
      ],
    );
    return result.rows[0];
  }

  async listAttempts(
    quizId: string,
    userId: string,
  ): Promise<QuizAttemptRecord[]> {
    const result = await this.db.runQuery<QuizAttemptRecord>(
      `
        SELECT
          id,
          quiz_id AS "quizId",
          user_id AS "userId",
          answers,
          score,
          total,
          created_at AS "createdAt"
        FROM quiz_attempts
        WHERE quiz_id = $1 AND user_id = $2
        ORDER BY created_at DESC
      `,
      [quizId, userId],
    );
    return result.rows;
  }

  async listRoadmapLessonContent(
    roadmapId: string,
  ): Promise<Array<{ title: string; description: string | null }>> {
    const result = await this.db.runQuery<{
      title: string;
      description: string | null;
    }>(
      `
        SELECT l.title, l.description
        FROM roadmap_lesson rl
        INNER JOIN lessons l ON l.id = rl.lesson_id
        WHERE rl.roadmap_id = $1
        ORDER BY rl.lesson_order ASC
      `,
      [roadmapId],
    );
    return result.rows;
  }
}
