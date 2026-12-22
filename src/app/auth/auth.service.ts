import {
  Inject,
  Injectable,
  UnauthorizedException,
  Logger,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UserService } from '../user/user.service';
import { JwtService } from '@nestjs/jwt';
import { jwtPayload } from '../../types/jwtPayload.types';
import refreshJwtConfig from '../../config/refresh-jwt.config';
import type { ConfigType } from '@nestjs/config';
import * as argon2 from 'argon2';
import { randomInt } from 'crypto';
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
import { RegisterDto } from './dto/register.dto';
import { PasswordLoginDto } from './dto/password-login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { EmailOtpRepository } from './otp/email-otp.repository';
import { OtpPurpose } from './otp/email-otp.types';
import { MAIL_SENDER, type MailSender } from './mail/mail-sender';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const VERIFY_EMAIL_MESSAGE = 'Verification code sent';
const RESEND_OTP_MESSAGE = 'If an account exists, a verification code was sent';
const FORGOT_PASSWORD_MESSAGE = 'If an account exists, a reset code was sent';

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
    private readonly otpRepo: EmailOtpRepository,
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
    if (user) return user;
    this.logger.log(`User logged in with social: ${email}`);
    return this.userService.create({
      ...socialUser,
      email,
    });
  }

  async register(dto: RegisterDto) {
    const username = dto.username.trim().toLowerCase();
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(dto.password);
    const user = await this.userService.createPasswordUser({
      name: dto.name?.trim() || username,
      email,
      username,
      passwordHash,
    });
    await this.issueOtp(String(user.id), email, 'verify_email');
    return { message: VERIFY_EMAIL_MESSAGE, email };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userService.findPasswordUserByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid verification code');
    }
    await this.consumeValidOtp(user.id, 'verify_email', dto.otp, {
      invalidMessage: 'Invalid verification code',
    });
    await this.userService.markEmailVerified(user.id);
    return this.login(user.id);
  }

  async resendOtp(dto: ResendOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userService.findPasswordUserByEmail(email);
    if (user?.passwordHash && !user.emailVerifiedAt) {
      await this.issueOtp(user.id, email, 'verify_email', {
        skipOnCooldown: true,
      });
    }
    return { message: RESEND_OTP_MESSAGE };
  }

  async loginWithPassword(dto: PasswordLoginDto) {
    const identifier = dto.identifier.trim().toLowerCase();
    const user =
      await this.userService.findPasswordUserByIdentifier(identifier);
    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const matches = await argon2.verify(user.passwordHash, dto.password);
    if (!matches) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException('Email not verified');
    }
    return this.login(user.id);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const identifier = dto.identifier.trim().toLowerCase();
    const user =
      await this.userService.findPasswordUserByIdentifier(identifier);
    if (user?.passwordHash && user.emailVerifiedAt) {
      await this.issueOtp(user.id, user.email, 'reset_password', {
        skipOnCooldown: true,
      });
    }
    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const identifier = dto.identifier.trim().toLowerCase();
    const user =
      await this.userService.findPasswordUserByIdentifier(identifier);
    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid reset code');
    }
    await this.consumeValidOtp(user.id, 'reset_password', dto.otp, {
      invalidMessage: 'Invalid reset code',
    });
    const passwordHash = await argon2.hash(dto.newPassword);
    await this.userService.updatePasswordHash(user.id, passwordHash);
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

  private async issueOtp(
    userId: string,
    email: string,
    purpose: OtpPurpose,
    options?: { skipOnCooldown?: boolean },
  ) {
    const latest = await this.otpRepo.findLatest(userId, purpose);
    if (
      latest &&
      Date.now() - new Date(latest.createdAt).getTime() < OTP_COOLDOWN_MS
    ) {
      if (options?.skipOnCooldown) {
        return;
      }
      throw new ForbiddenException(
        'Please wait before requesting another code',
      );
    }

    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = await argon2.hash(otp);
    await this.otpRepo.consumeActive(userId, purpose);
    await this.otpRepo.create({
      userId,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    try {
      await this.mailSender.sendOtpEmail({ to: email, otp, purpose });
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Could not send email');
    }
  }

  private async consumeValidOtp(
    userId: string,
    purpose: OtpPurpose,
    otp: string,
    options: { invalidMessage: string },
  ) {
    const record = await this.otpRepo.findLatestActive(userId, purpose);
    if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
      throw new UnauthorizedException(options.invalidMessage);
    }
    if (record.attemptCount >= OTP_MAX_ATTEMPTS) {
      await this.otpRepo.consume(record.id);
      throw new UnauthorizedException(options.invalidMessage);
    }

    const matches = await argon2.verify(record.codeHash, otp);
    if (!matches) {
      const attempts = await this.otpRepo.incrementAttempts(record.id);
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await this.otpRepo.consume(record.id);
      }
      throw new UnauthorizedException(options.invalidMessage);
    }

    await this.otpRepo.consume(record.id);
  }
}
