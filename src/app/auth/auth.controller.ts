import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { Public } from 'src/common/decorators/public.decorator';
import { RefreshJwtAuthGuard } from './guards/refresh-jwt-auth/refresh-jwt-auth.guard';
import { User } from 'src/common/decorators/user.decorator';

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
