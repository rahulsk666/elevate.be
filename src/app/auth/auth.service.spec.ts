import { Logger } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const userService = {
    updateHashedRefreshToken: jest.fn(),
    findById: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn() };
  const http = {};
  const refreshTokenConfig = { secret: 'refresh', expiresIn: '7d' };
  const googleClientConfig = {
    client_id: 'id',
    client_secret: 'secret',
    callback_url: 'http://localhost',
  };
  const githubClientConfig = { client_id: 'id', client_secret: 'secret' };

  const service = new AuthService(
    userService as never,
    jwtService as never,
    http as never,
    refreshTokenConfig as never,
    googleClientConfig,
    githubClientConfig,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not log access or refresh tokens on login', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jwtService.signAsync
      .mockResolvedValueOnce('access-token')
      .mockResolvedValueOnce('refresh-token');
    userService.updateHashedRefreshToken.mockResolvedValue({ id: 'user-1' });

    await service.login('user-1');

    const messages = logSpy.mock.calls.map((call) => String(call[0]));
    expect(messages.join(' ')).not.toContain('access-token');
    expect(messages.join(' ')).not.toContain('refresh-token');
    logSpy.mockRestore();
  });

  it('clears the hashed refresh token on sign out', async () => {
    userService.updateHashedRefreshToken.mockResolvedValue({ id: 'user-1' });
    await service.signOut('user-1');
    expect(userService.updateHashedRefreshToken).toHaveBeenCalledWith(
      'user-1',
      null,
    );
  });
});
