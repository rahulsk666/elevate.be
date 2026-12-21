import { Injectable } from '@nestjs/common';
import { AnalyticsRepository } from './analytics.repository';

@Injectable()
export class AnalyticsService {
  constructor(private readonly analyticsRepo: AnalyticsRepository) {}

  async dashboard(userId: string) {
    const courseIds = await this.analyticsRepo.listAccessibleCourseIds(userId);
    const [completion, recentActivity, quizzes, weakTopics] = await Promise.all(
      [
        this.analyticsRepo.completionForUser(userId, courseIds),
        this.analyticsRepo.recentActivity(userId),
        this.analyticsRepo.quizStats(userId),
        this.analyticsRepo.weakTopics(userId),
      ],
    );
    return {
      courseCount: courseIds.length,
      completion,
      recentActivity,
      quizzes,
      weakTopics,
    };
  }

  async quizSuggestions(userId: string) {
    const courseIds = await this.analyticsRepo.listAccessibleCourseIds(userId);
    const [sources, weakTopics] = await Promise.all([
      this.analyticsRepo.suggestionSources(userId, courseIds),
      this.analyticsRepo.weakTopics(userId),
    ]);
    return {
      weakTopics,
      lessons: sources.map((lesson) => ({
        lessonId: lesson.lessonId,
        title: lesson.title,
        reason: weakTopics.length
          ? 'Review this lesson and generate a quiz for a weak topic'
          : 'Generate a quiz from this enrolled or owned lesson',
      })),
    };
  }
}
