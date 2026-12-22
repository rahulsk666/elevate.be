import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UserModule } from '../user/user.module';
import { ConfigModule } from '@nestjs/config';
import googleOauthConfig from 'src/config/google-oauth.config';
import { JwtModule } from '@nestjs/jwt';
import jwtConfig from 'src/config/jwt.config';
import { JwtStrategy } from './strategies/jwt.strategy';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './guards/jwt-auth/jwt-auth.guard';
import refreshJwtConfig from '../../config/refresh-jwt.config';
import { RefreshJwtStrategy } from './strategies/refresh-jwt.strategy';
import { HttpModule } from '@nestjs/axios';
import githubOauthConfig from 'src/config/github-oauth.config';
import mailConfig from 'src/config/mail.config';
import { DatabaseModule } from 'src/database/database.module';
import { AuthTokenRepository } from './tokens/auth-token.repository';
import { MAIL_SENDER } from './mail/mail-sender';
import { SmtpMailSender } from './mail/smtp-mail.sender';
import { AuthThrottleGuard } from './guards/auth-throttle.guard';

@Module({
  imports: [
    HttpModule,
    UserModule,
    DatabaseModule,
    ConfigModule.forFeature(googleOauthConfig),
    ConfigModule.forFeature(githubOauthConfig),
    ConfigModule.forFeature(mailConfig),
    JwtModule.registerAsync(jwtConfig.asProvider()),
    ConfigModule.forFeature(jwtConfig),
    ConfigModule.forFeature(refreshJwtConfig),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthTokenRepository,
    SmtpMailSender,
    AuthThrottleGuard,
    {
      provide: MAIL_SENDER,
      useExisting: SmtpMailSender,
    },
    JwtStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    RefreshJwtStrategy,
  ],
})
export class AuthModule {}
