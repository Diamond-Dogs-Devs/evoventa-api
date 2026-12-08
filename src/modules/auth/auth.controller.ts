import { Body, Controller, Post, Res, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';

import { AuthService } from './auth.service';

import { AuthGuard, GetToken, GetUser, Roles, RolesGuard } from '../../common';
import type { CurrentUser } from '../../common';
import { LoginUserDto, RegisterUserDto } from './dto';
import type { Response } from 'express';
import { userAuthCookieOptions } from '../../common/security/user-auth-cookie';
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  registerUser(
    @Body() registerUserDto: RegisterUserDto,
    @GetUser() user: CurrentUser,
  ) {
    return this.authService.registerUser(registerUserDto, user.businessId);
  }

  @Post('login')
  async loginUser(
    @Body() loginUserDto: LoginUserDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const data = await this.authService.loginUser(loginUserDto);
    response.status(200);
    if (data.user) {
      response.cookie('access_token', data.token, userAuthCookieOptions);
    }
    return data;
  }

  @Post('verifyBusinessRegistration')
  async verifyBusinessRegistration(@GetToken() token: string | undefined) {
    await this.authService.verifyBusinessRegistrationToken(token);
    return { valid: true };
  }

  @UseGuards(AuthGuard)
  @Post('verifyToken')
  verifyToken(@GetToken() token: string) {
    return this.authService.verifyToken(token);
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    response.status(200).clearCookie('access_token', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });

    return {
      success: true,
    };
  }
}
