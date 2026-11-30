import { Body, Controller, Param, Post, Query } from '@nestjs/common';
import { ProspectService } from './prospect.service';
import { CreateProspectDto } from './dtos/register-user.dto';
import { AuthProvider } from '@prisma/client';
@Controller('prospect')
export class ProspectController {
  constructor(private readonly prospectService: ProspectService) {}

  @Post(':authProvider')
  register(
    @Param('authProvider') authProvider: AuthProvider,
    @Body() registerBody: CreateProspectDto,
  ) {
    return this.prospectService.register(authProvider, registerBody);
  }
}
