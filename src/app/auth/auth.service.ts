import {
  Inject,
  Injectable,
  UnauthorizedException,
  Logger,
  ForbiddenException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UserService } from '../user/user.service';
import { JwtService } from '@nestjs/jwt';
import { jwtPayload } from '../../types/jwtPayload.types';
import refreshJwtConfig from '../../config/refresh-jwt.config';
import type { ConfigType } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import googleOauthConfig from 'src/config/google-oauth.config';
import { SocialUser } from 'src/types/user.types';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import githubOauthConfig from 'src/config/github-oauth.config';
import {
  GithubEmail,
  GithubProfile,
  GithubTokenResponse,
} from 'src/types/github.types';
import mailConfig from 'src/config/mail.config';
import { SignupDto } from './dto/signup.dto';
import { PasswordLoginDto } from './dto/password-login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { AuthTokenRepository } from './tokens/auth-token.repository';
import { AuthTokenPurpose } from './tokens/auth-token.types';
import { MAIL_SENDER, type MailSender } from './mail/mail-sender';

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const SIGNUP_MESSAGE = 'Check your email to verify your account';
const RESEND_MESSAGE = 'If an account exists, a verification email was sent';
const FORGOT_PASSWORD_MESSAGE = 'If an account exists, a reset email was sent';
const INVALID_CREDENTIALS = 'Email/username or password is incorrect';
const UNVERIFIED_EMAIL = 'Verify your email before logging in';
const INVALID_LINK = 'This link is invalid or expired';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private googleClient: OAuth2Client;
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly http: HttpService,
    @Inject(refreshJwtConfig.KEY)
    private readonly refreshTokenConfig: ConfigType<typeof refreshJwtConfig>,
    @Inject(googleOauthConfig.KEY)
    private readonly googleClientConfig: ConfigType<typeof googleOauthConfig>,
    @Inject(githubOauthConfig.KEY)
    private readonly githubClientConfig: ConfigType<typeof githubOauthConfig>,
    @Inject(mailConfig.KEY)
    private readonly mail: ConfigType<typeof mailConfig>,
    private readonly tokenRepo: AuthTokenRepository,
    @Inject(MAIL_SENDER)
    private readonly mailSender: MailSender,
  ) {
    this.googleClient = new OAuth2Client(
      this.googleClientConfig.client_id,
      this.googleClientConfig.client_secret,
      this.googleClientConfig.callback_url,
    );
  }

  async googleLogin(code: string) {
    const { tokens } = await this.googleClient.getToken(code);

    if (!tokens.id_token) {
      throw new UnauthorizedException('No token returned from google');
    }

    const ticket = await this.googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: this.googleClientConfig.client_id,
    });
    const payload = ticket.getPayload();
    if (!payload) {
      throw new UnauthorizedException('Invalid token from google');
    }
    const user = await this.ValidateUser({
      email: payload.email ?? '',
      name: payload.name ?? '',
      image: payload.picture ?? '',
    });
    return this.login(user.id);
  }

  async githubLogin(code: string) {
    const tokenRes = await firstValueFrom(
      this.http.post<GithubTokenResponse>(
        'https://github.com/login/oauth/access_token',
        {
          client_id: this.githubClientConfig.client_id,
          client_secret: this.githubClientConfig.client_secret,
          code,
        },
        {
          headers: { Accept: 'application/json' },
        },
      ),
    );

    const githubToken = tokenRes.data?.access_token;

    if (!githubToken) {
      throw new UnauthorizedException('GitHub token exchange failed');
    }

    const profileRes = await firstValueFrom(
      this.http.get<GithubProfile>('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${githubToken}`,
        },
      }),
    );

    const emailsRes = await firstValueFrom(
      this.http.get<GithubEmail[]>('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${githubToken}`,
        },
      }),
    );

    const primaryEmail = emailsRes.data.find(
      (e) => e.primary && e.verified,
    )?.email;

    if (!primaryEmail) {
      throw new UnauthorizedException('No verified email found from GitHub');
    }

    const user = await this.ValidateUser({
      email: primaryEmail,
      name: profileRes.data.name ?? profileRes.data.login,
      image: profileRes.data.avatar_url,
    });

    return this.login(user.id);
  }

  async ValidateUser(socialUser: SocialUser) {
    const email = socialUser.email.trim().toLowerCase();
    const user = await this.userService.findByEmail(email);
    if (user) {
      if (!user.emailVerified) {
        return this.userService.markEmailVerified(String(user.id));
      }
      return user;
    }
    this.logger.log(`User logged in with social: ${email}`);
    return this.userService.create({
      ...socialUser,
      email,
    });
  }

  async signup(dto: SignupDto) {
    const username = dto.username.trim().toLowerCase();
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(dto.password);
    const user = await this.userService.createPasswordUser({
      name: dto.name.trim(),
      email,
      username,
      passwordHash,
    });
    await this.issueLink(String(user.id), email, 'email_verify');
    return { message: SIGNUP_MESSAGE, email };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const record = await this.consumeValidToken(dto.token, 'email_verify');
    await this.userService.markEmailVerified(record.userId);
    return { message: 'Email verified' };
  }

  async resendVerification(dto: ResendVerificationDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userService.findPasswordUserByEmail(email);
    if (user?.passwordHash && !user.emailVerifiedAt) {
      await this.issueLink(user.id, email, 'email_verify');
    }
    return { message: RESEND_MESSAGE };
  }

  async loginWithPassword(dto: PasswordLoginDto) {
    const identifier = dto.identifier.trim().toLowerCase();
    const user =
      await this.userService.findPasswordUserByIdentifier(identifier);
    if (!user?.passwordHash) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    const matches = await argon2.verify(user.passwordHash, dto.password);
    if (!matches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException(UNVERIFIED_EMAIL);
    }
    return this.login(user.id);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userService.findPasswordUserByEmail(email);
    if (user) {
      await this.issueLink(user.id, user.email, 'password_reset');
    }
    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.consumeValidToken(dto.token, 'password_reset');
    const passwordHash = await argon2.hash(dto.password);
    await this.userService.updatePasswordHash(record.userId, passwordHash);
    await this.userService.markEmailVerified(record.userId);
    await this.tokenRepo.invalidateActive(record.userId, 'password_reset');
    return { message: 'Password updated' };
  }

  async setPassword(userId: string, dto: SetPasswordDto) {
    const user = await this.userService.findPasswordUserById(userId);
    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required');
      }
      const matches = await argon2.verify(
        user.passwordHash,
        dto.currentPassword,
      );
      if (!matches) {
        throw new UnauthorizedException(INVALID_CREDENTIALS);
      }
    }
    const passwordHash = await argon2.hash(dto.password);
    await this.userService.updatePasswordHash(userId, passwordHash);
    return { message: 'Password updated' };
  }

  async login(userId: string) {
    const { accessToken, refreshToken } = await this.generateToken(userId);
    const hashedRefreshToken = await argon2.hash(refreshToken);
    const user = await this.userService.updateHashedRefreshToken(
      userId,
      hashedRefreshToken,
    );
    this.logger.log(`User logged in: ${userId}`);

    return {
      user,
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(userId: string) {
    const { accessToken, refreshToken } = await this.generateToken(userId);
    const hashedRefreshToken = await argon2.hash(refreshToken);
    const user = await this.userService.updateHashedRefreshToken(
      userId,
      hashedRefreshToken,
    );
    this.logger.log(`User refreshed token: ${userId}`);
    return {
      user,
      accessToken,
      refreshToken,
    };
  }

  async generateToken(userId: string) {
    const payload: jwtPayload = { id: userId };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.jwtService.signAsync(payload, this.refreshTokenConfig),
    ]);
    return {
      id: userId,
      accessToken,
      refreshToken,
    };
  }

  async validateHashedRefreshToken(userId: string, refreshToken: string) {
    const user = await this.userService.findById(userId);
    if (!user || !user.hashedRefreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const refreshTokenMatch = await argon2.verify(
      user.hashedRefreshToken,
      refreshToken,
    );
    if (!refreshTokenMatch) {
      throw new UnauthorizedException('Inavalid refresh token');
    }
    return { id: userId };
  }

  async signOut(userId: string) {
    this.logger.log(`User signed out: ${userId}`);
    return await this.userService.updateHashedRefreshToken(userId, null);
  }

  private async issueLink(
    userId: string,
    email: string,
    purpose: AuthTokenPurpose,
  ) {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const ttl = purpose === 'email_verify' ? VERIFY_TTL_MS : RESET_TTL_MS;
    await this.tokenRepo.invalidateActive(userId, purpose);
    await this.tokenRepo.create({
      userId,
      purpose,
      tokenHash,
      expiresAt: new Date(Date.now() + ttl),
    });

    const path =
      purpose === 'email_verify' ? '/verify-email' : '/reset-password';
    const url = `${this.mail.frontendUrl}${path}?token=${rawToken}`;

    try {
      if (purpose === 'email_verify') {
        await this.mailSender.sendVerificationEmail({ to: email, url });
      } else {
        await this.mailSender.sendPasswordResetEmail({ to: email, url });
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Could not send email');
    }
  }

  private async consumeValidToken(rawToken: string, purpose: AuthTokenPurpose) {
    const record = await this.tokenRepo.findValidByHash(
      hashToken(rawToken),
      purpose,
    );
    if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
      throw new BadRequestException(INVALID_LINK);
    }
    await this.tokenRepo.markUsed(record.id);
    return record;
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
