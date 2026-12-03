import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { userAuthCookieOptions } from '../../common/security/user-auth-cookie';
import { ProspectAccessGuard } from '../register/guards/prospect-access.guard';
import type { ProspectRequest } from '../register/guards/prospect-access.guard';
import { CompleteProspectDto } from './dto/complete-prospect.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersOnboardingController {
  constructor(private readonly usersService: UsersService) {}

  @Post('onboarding')
  @UseGuards(ProspectAccessGuard)
  async complete(
    @Req() request: ProspectRequest,
    @Body() dto: CompleteProspectDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const data = await this.usersService.completeProspectRegistration(
      request.prospect.id,
      dto,
    );
    response.cookie('access_token', data.access_token, userAuthCookieOptions);
    return data;
  }
}
