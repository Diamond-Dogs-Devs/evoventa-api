import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { ProspectService } from '../prospect.service';

export interface ProspectRequest extends Request {
  prospect: { id: string };
}

@Injectable()
export class ProspectAccessGuard implements CanActivate {
  constructor(private readonly prospectService: ProspectService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ProspectRequest>();
    const cookie = request.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('access_token='));
    const token = cookie?.slice('access_token='.length);

    if (!token) {
      throw new ForbiddenException('access_token cookie required');
    }

    request.prospect = await this.prospectService.verifyAccessToken(token);
    return true;
  }
}
