import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import {
  ProspectAccessGuard,
  ProspectRequest,
} from '../../register/guards/prospect-access.guard';

export type BusinessRegistrationUser = Awaited<
  ReturnType<AuthService['verifyBusinessRegistrationToken']>
>;

export interface BusinessCreationRequest extends ProspectRequest {
  registrationUser?: BusinessRegistrationUser;
}

@Injectable()
export class BusinessCreationGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly prospectGuard: ProspectAccessGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<BusinessCreationRequest>();
    if (!request.headers.authorization) {
      return this.prospectGuard.canActivate(context);
    }

    const [scheme, token] = request.headers.authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Invalid business registration token');
    }

    request.registrationUser =
      await this.auth.verifyBusinessRegistrationToken(token);
    return true;
  }
}
