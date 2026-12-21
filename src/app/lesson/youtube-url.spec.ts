import { isYoutubeUrl } from './youtube-url';

describe('isYoutubeUrl', () => {
  it('accepts youtube.com and youtu.be URLs', () => {
    expect(isYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      true,
    );
    expect(isYoutubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
    expect(isYoutubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      true,
    );
  });

  it('rejects non-YouTube URLs', () => {
    expect(isYoutubeUrl('https://example.com/watch?v=dQw4w9WgXcQ')).toBe(false);
    expect(isYoutubeUrl('not-a-url')).toBe(false);
  });
});
