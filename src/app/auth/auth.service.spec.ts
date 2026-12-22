import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
import { AuthService } from './auth.service';
import { AuthTokenRecord } from './tokens/auth-token.types';

describe('AuthService', () => {
  const userService = {
    updateHashedRefreshToken: jest.fn(),
    findById: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    createPasswordUser: jest.fn(),
    findPasswordUserByEmail: jest.fn(),
    findPasswordUserByIdentifier: jest.fn(),
    findPasswordUserById: jest.fn(),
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
  const mail = { frontendUrl: 'http://localhost:5173' };
  const tokenRepo = {
    findValidByHash: jest.fn(),
    invalidateActive: jest.fn(),
    create: jest.fn(),
    markUsed: jest.fn(),
  };
  const mailSender = {
    sendVerificationEmail: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
  };

  const service = new AuthService(
    userService as never,
    jwtService as never,
    http as never,
    refreshTokenConfig as never,
    googleClientConfig,
    githubClientConfig,
    mail,
    tokenRepo as never,
    mailSender,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jwtService.signAsync
      .mockResolvedValueOnce('access-token')
      .mockResolvedValueOnce('refresh-token');
    userService.updateHashedRefreshToken.mockResolvedValue({ id: 'user-1' });
    tokenRepo.invalidateActive.mockResolvedValue(undefined);
    tokenRepo.create.mockResolvedValue({});
    tokenRepo.markUsed.mockResolvedValue(undefined);
    mailSender.sendVerificationEmail.mockResolvedValue(undefined);
    mailSender.sendPasswordResetEmail.mockResolvedValue(undefined);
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

  it('signs up an unverified user and emails a verification link', async () => {
    userService.createPasswordUser.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
    });

    const result = await service.signup({
      name: 'Ada Lovelace',
      username: 'Ada_Lovelace',
      email: 'Ada@Example.com',
      password: 'correct-horse',
    });

    expect(userService.createPasswordUser).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'ada_lovelace',
        email: 'ada@example.com',
        name: 'Ada Lovelace',
      }),
    );
    expect(mailSender.sendVerificationEmail).toHaveBeenCalledTimes(1);
    const verificationCalls = mailSender.sendVerificationEmail.mock
      .calls as Array<[{ to: string; url: string }]>;
    const verificationMail = verificationCalls[0][0];
    expect(verificationMail.to).toBe('ada@example.com');
    expect(verificationMail.url).toContain('/verify-email?token=');
    expect(result).toEqual({
      message: 'Check your email to verify your account',
      email: 'ada@example.com',
    });
    expect(result).not.toHaveProperty('accessToken');
  });

  it('returns conflict when signup hits an existing email', async () => {
    userService.createPasswordUser.mockRejectedValue(
      new ConflictException('Email already registered'),
    );

    await expect(
      service.signup({
        name: 'Ada Lovelace',
        username: 'ada_lovelace',
        email: 'ada@example.com',
        password: 'correct-horse',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mailSender.sendVerificationEmail).not.toHaveBeenCalled();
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
    ).rejects.toEqual(
      new UnauthorizedException('Email/username or password is incorrect'),
    );
  });

  it('verifies email with a valid token', async () => {
    const token = 'a'.repeat(64);
    tokenRepo.findValidByHash.mockResolvedValue(
      activeToken(hashToken(token), 'email_verify'),
    );
    userService.markEmailVerified.mockResolvedValue({ id: 'user-1' });

    await expect(service.verifyEmail({ token })).resolves.toEqual({
      message: 'Email verified',
    });
    expect(userService.markEmailVerified).toHaveBeenCalledWith('user-1');
    expect(tokenRepo.markUsed).toHaveBeenCalled();
  });

  it('rejects an expired verification token', async () => {
    tokenRepo.findValidByHash.mockResolvedValue({
      ...activeToken('hash', 'email_verify'),
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      service.verifyEmail({ token: 'a'.repeat(64) }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns a generic resend response for unknown emails', async () => {
    userService.findPasswordUserByEmail.mockResolvedValue(null);

    await expect(
      service.resendVerification({ email: 'missing@example.com' }),
    ).resolves.toEqual({
      message: 'If an account exists, a verification email was sent',
    });
    expect(mailSender.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('returns a generic forgot-password response and emails known accounts', async () => {
    userService.findPasswordUserByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
    });

    await expect(
      service.forgotPassword({ email: 'ada@example.com' }),
    ).resolves.toEqual({
      message: 'If an account exists, a reset email was sent',
    });
    expect(mailSender.sendPasswordResetEmail).toHaveBeenCalled();
  });

  it('resets a password, consumes the token, and marks the email verified', async () => {
    const token = 'b'.repeat(64);
    tokenRepo.findValidByHash.mockResolvedValue(
      activeToken(hashToken(token), 'password_reset'),
    );
    userService.updatePasswordHash.mockResolvedValue({ id: 'user-1' });
    userService.markEmailVerified.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.resetPassword({
        token,
        password: 'new-correct-horse',
      }),
    ).resolves.toEqual({ message: 'Password updated' });
    expect(userService.updatePasswordHash).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
    );
    expect(userService.markEmailVerified).toHaveBeenCalledWith('user-1');
    expect(tokenRepo.markUsed).toHaveBeenCalled();
  });
});

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function activeToken(
  tokenHash: string,
  purpose: AuthTokenRecord['purpose'],
): AuthTokenRecord {
  return {
    id: 'token-1',
    userId: 'user-1',
    purpose,
    tokenHash,
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    createdAt: new Date(),
  };
}
