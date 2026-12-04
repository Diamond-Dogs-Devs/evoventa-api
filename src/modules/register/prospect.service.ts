import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
  ForbiddenException,
} from '@nestjs/common';
import { AuthProvider, PrismaClient } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { CreateProspectDto } from './dtos/register-user.dto';

@Injectable()
export class ProspectService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('RegisterService');

  constructor(private readonly jwtService: JwtService) {
    super();
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database Connected');
  }

  async register(
    authProvider: AuthProvider,
    registerProspect: CreateProspectDto,
  ) {
    try {
      if (authProvider !== AuthProvider.LOCAL) {
        throw new HttpException(
          'Google identity verification is not configured',
          HttpStatus.BAD_REQUEST,
        );
      }

      const existingProspect = await this.prospect.findUnique({
        where: { email: registerProspect.email },
      });

      if (existingProspect) {
        throw new HttpException(
          'Prospect with this email already exists',
          HttpStatus.BAD_REQUEST,
        );
      }

      const existingUser = await this.user.findUnique({
        where: { email: registerProspect.email },
      });
      if (existingUser) {
        throw new HttpException(
          'User with this email already exists',
          HttpStatus.BAD_REQUEST,
        );
      }

      const { password, ...rest } = registerProspect;
      if (!password) {
        throw new HttpException('Password is required', HttpStatus.BAD_REQUEST);
      }

      const prospect = await this.prospect.create({
        data: {
          ...rest,
          authProvider,
          password: bcrypt.hashSync(password, 10),
        },
      });
      const { password: _password, ...publicProspect } = prospect;
      const access_token = await this.jwtService.signAsync({
        sub: prospect.id,
        type: 'prospect',
      });

      return { prospect: publicProspect, access_token };
    } catch (error) {
      this.logger.error(error);

      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException('Error creating user', HttpStatus.BAD_REQUEST);
    }
  }

  async verifyAccessToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
        type?: string;
      }>(token);

      if (payload.type !== 'prospect' || !payload.sub) {
        throw new ForbiddenException('Invalid prospect token');
      }

      const prospect = await this.prospect.findUnique({
        where: { id: payload.sub },
        select: { id: true },
      });
      if (!prospect) {
        throw new ForbiddenException('Invalid prospect token');
      }

      return prospect;
    } catch {
      throw new ForbiddenException('Invalid prospect token');
    }
  }
}
