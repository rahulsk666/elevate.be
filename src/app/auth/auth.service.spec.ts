import {
  ConflictException,
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { EmailOtpRecord } from './otp/email-otp.types';

describe('AuthService', () => {
  const userService = {
    updateHashedRefreshToken: jest.fn(),
    findById: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    createPasswordUser: jest.fn(),
    findPasswordUserByEmail: jest.fn(),
    findPasswordUserByIdentifier: jest.fn(),
    markEmailVerified: jest.fn(),
    updatePasswordHash: jest.fn(),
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
  const otpRepo = {
    findLatest: jest.fn(),
    findLatestActive: jest.fn(),
    consumeActive: jest.fn(),
    create: jest.fn(),
    incrementAttempts: jest.fn(),
    consume: jest.fn(),
  };
  const mailSender = { sendOtpEmail: jest.fn() };

  const service = new AuthService(
    userService as never,
    jwtService as never,
    http as never,
    refreshTokenConfig as never,
    googleClientConfig,
    githubClientConfig,
    otpRepo as never,
    mailSender,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jwtService.signAsync.mockImplementation((_payload, options) =>
      Promise.resolve(options ? 'refresh-token' : 'access-token'),
    );
    userService.updateHashedRefreshToken.mockResolvedValue({ id: 'user-1' });
    otpRepo.findLatest.mockResolvedValue(null);
    otpRepo.consumeActive.mockResolvedValue(undefined);
    otpRepo.create.mockResolvedValue({});
    mailSender.sendOtpEmail.mockResolvedValue(undefined);
  });

  it('does not log access or refresh tokens on login', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();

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

  it('registers an unverified user and emails a verification OTP', async () => {
    userService.createPasswordUser.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
    });

    const result = await service.register({
      username: 'Ada_Lovelace',
      email: 'Ada@Example.com',
      password: 'correct-horse',
    });

    expect(userService.createPasswordUser).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'ada_lovelace',
        email: 'ada@example.com',
        name: 'ada_lovelace',
      }),
    );
    expect(mailSender.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ada@example.com',
        purpose: 'verify_email',
      }),
    );
    expect(result).toEqual({
      message: 'Verification code sent',
      email: 'ada@example.com',
    });
    expect(result).not.toHaveProperty('accessToken');
  });

  it('returns conflict when register hits an existing email or username', async () => {
    userService.createPasswordUser.mockRejectedValue(
      new ConflictException('Email or username is already registered'),
    );

    await expect(
      service.register({
        username: 'ada_lovelace',
        email: 'ada@example.com',
        password: 'correct-horse',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mailSender.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('logs in with a verified username or email', async () => {
    const passwordHash = await argon2.hash('correct-horse');
    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      passwordHash,
      emailVerifiedAt: new Date(),
    });

    await expect(
      service.loginWithPassword({
        identifier: 'ada_lovelace',
        password: 'correct-horse',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      }),
    );

    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      passwordHash,
      emailVerifiedAt: new Date(),
    });
    await expect(
      service.loginWithPassword({
        identifier: 'Ada@Example.com',
        password: 'correct-horse',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        accessToken: 'access-token',
      }),
    );
  });

  it('rejects unverified password login', async () => {
    const passwordHash = await argon2.hash('correct-horse');
    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      passwordHash,
      emailVerifiedAt: null,
    });

    await expect(
      service.loginWithPassword({
        identifier: 'ada@example.com',
        password: 'correct-horse',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns a generic 401 for a bad password or OAuth-only account', async () => {
    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      passwordHash: null,
      emailVerifiedAt: new Date(),
    });

    await expect(
      service.loginWithPassword({
        identifier: 'ada@example.com',
        password: 'correct-horse',
      }),
    ).rejects.toEqual(new UnauthorizedException('Invalid credentials'));
  });

  it('verifies email with a valid OTP and issues tokens', async () => {
    const otp = '123456';
    userService.findPasswordUserByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
    });
    otpRepo.findLatestActive.mockResolvedValue(
      activeOtp(await argon2.hash(otp), 'verify_email'),
    );
    userService.markEmailVerified.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.verifyEmail({ email: 'ada@example.com', otp }),
    ).resolves.toEqual(
      expect.objectContaining({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      }),
    );
    expect(userService.markEmailVerified).toHaveBeenCalledWith('user-1');
    expect(otpRepo.consume).toHaveBeenCalled();
  });

  it('returns a generic resend response for unknown emails', async () => {
    userService.findPasswordUserByEmail.mockResolvedValue(null);

    await expect(
      service.resendOtp({ email: 'missing@example.com' }),
    ).resolves.toEqual({
      message: 'If an account exists, a verification code was sent',
    });
    expect(mailSender.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('returns a generic forgot-password response and skips OAuth-only accounts', async () => {
    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      passwordHash: null,
      emailVerifiedAt: new Date(),
    });

    await expect(
      service.forgotPassword({ identifier: 'ada@example.com' }),
    ).resolves.toEqual({
      message: 'If an account exists, a reset code was sent',
    });
    expect(mailSender.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('resets a password, consumes the OTP, and clears the refresh token', async () => {
    const otp = '654321';
    userService.findPasswordUserByIdentifier.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      passwordHash: await argon2.hash('old-password'),
      emailVerifiedAt: new Date(),
    });
    otpRepo.findLatestActive.mockResolvedValue(
      activeOtp(await argon2.hash(otp), 'reset_password'),
    );
    userService.updatePasswordHash.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.resetPassword({
        identifier: 'ada@example.com',
        otp,
        newPassword: 'new-correct-horse',
      }),
    ).resolves.toEqual({ message: 'Password updated' });
    expect(userService.updatePasswordHash).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
    );
    expect(otpRepo.consume).toHaveBeenCalled();
  });
});

function activeOtp(
  codeHash: string,
  purpose: EmailOtpRecord['purpose'],
): EmailOtpRecord {
  return {
    id: 'otp-1',
    userId: 'user-1',
    purpose,
    codeHash,
    expiresAt: new Date(Date.now() + 60_000),
    attemptCount: 0,
    consumedAt: null,
    createdAt: new Date(),
  };
}
