import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateLessonDto } from './create-lesson.dto';

describe('CreateLessonDto', () => {
  const roadmapId = '550e8400-e29b-41d4-a716-446655440000';

  it('allows note lessons without a url', async () => {
    const dto = plainToInstance(CreateLessonDto, {
      title: 'Notes',
      lessonType: 'note',
      roadmap_id: roadmapId,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('requires a url for link lessons', async () => {
    const dto = plainToInstance(CreateLessonDto, {
      title: 'Docs',
      lessonType: 'link',
      roadmap_id: roadmapId,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts video lessons with a url', async () => {
    const dto = plainToInstance(CreateLessonDto, {
      title: 'Watch providers',
      lessonType: 'video',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      roadmap_id: roadmapId,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
