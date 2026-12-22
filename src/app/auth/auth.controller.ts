import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { Public } from 'src/common/decorators/public.decorator';
import { RefreshJwtAuthGuard } from './guards/refresh-jwt-auth/refresh-jwt-auth.guard';
import { User } from 'src/common/decorators/user.decorator';
import { SignupDto } from './dto/signup.dto';
import { PasswordLoginDto } from './dto/password-login.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { AuthThrottleGuard } from './guards/auth-throttle.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('google/login')
  @ApiOperation({ summary: 'Exchange a Google OAuth code for tokens' })
  @ApiBody({ schema: { properties: { code: { type: 'string' } } } })
  handleGoogleLogin(@Body('code') code: string) {
    return this.authService.googleLogin(code);
  }

  @Public()
  @Post('github/login')
  @ApiOperation({ summary: 'Exchange a GitHub OAuth code for tokens' })
  @ApiBody({ schema: { properties: { code: { type: 'string' } } } })
  handleGithubLogin(@Body('code') code: string) {
    return this.authService.githubLogin(code);
  }

  @Public()
  @UseGuards(AuthThrottleGuard)
  @Post('signup')
  @ApiOperation({
    summary: 'Sign up with name, email, username, and password',
    description:
      'Creates an unverified account and emails a verification link. Tokens are issued only after the email is verified.',
  })
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Verify a password account email with a token',
  })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Public()
  @UseGuards(AuthThrottleGuard)
  @Post('resend-verification')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Resend an email verification link',
  })
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto);
  }

  @Public()
  @UseGuards(AuthThrottleGuard)
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Log in with username or email and password',
  })
  loginWithPassword(@Body() dto: PasswordLoginDto) {
    return this.authService.loginWithPassword(dto);
  }

  @Public()
  @UseGuards(AuthThrottleGuard)
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Request a password reset link',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Reset a password with a token',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('password')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set or change the current user password' })
  setPassword(@User('id') userId: string, @Body() dto: SetPasswordDto) {
    return this.authService.setPassword(userId, dto);
  }

  @Public()
  @UseGuards(RefreshJwtAuthGuard)
  @Post('refresh')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Rotate access and refresh tokens' })
  refreshToken(@User('id') userId: string) {
    return this.authService.refreshToken(userId);
  }

  @Post('signout')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sign out the current user' })
  async signOut(@User('id') userId: string) {
    await this.authService.signOut(userId);
    return { message: 'Logged out successfully' };
  }
}
