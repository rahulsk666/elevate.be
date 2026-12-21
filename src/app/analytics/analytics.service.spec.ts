import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const analyticsRepo = {
    listAccessibleCourseIds: jest.fn(),
    completionForUser: jest.fn(),
    recentActivity: jest.fn(),
    quizStats: jest.fn(),
    weakTopics: jest.fn(),
    suggestionSources: jest.fn(),
  };
  const service = new AnalyticsService(analyticsRepo as never);

  it('returns dashboard aggregates for accessible courses', async () => {
    analyticsRepo.listAccessibleCourseIds.mockResolvedValue(['course-1']);
    analyticsRepo.completionForUser.mockResolvedValue({
      totalLessons: 2,
      completedLessons: 1,
      inProgressLessons: 0,
      percentComplete: 50,
    });
    analyticsRepo.recentActivity.mockResolvedValue([]);
    analyticsRepo.quizStats.mockResolvedValue({
      attempts: 1,
      averagePercent: 80,
    });
    analyticsRepo.weakTopics.mockResolvedValue([]);

    const result = await service.dashboard('user-1');
    expect(result.courseCount).toBe(1);
    expect(result.completion.percentComplete).toBe(50);
  });
});
