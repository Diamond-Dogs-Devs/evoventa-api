import { Body, Controller, Param, ParseEnumPipe, Post } from '@nestjs/common';
import { ProspectService } from './prospect.service';
import { CreateProspectDto } from './dtos/register-user.dto';
import { AuthProvider } from '@prisma/client';
@Controller('prospect')
export class ProspectController {
  constructor(private readonly prospectService: ProspectService) {}

  @Post(':authProvider')
  register(
    @Param('authProvider', new ParseEnumPipe(AuthProvider))
    authProvider: AuthProvider,
    @Body() registerBody: CreateProspectDto,
  ) {
    return this.prospectService.register(authProvider, registerBody);
  }
}
