import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { LoginUserDto, RegisterUserDto } from './dto';
import { JWTPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService extends PrismaClient {
  constructor(private readonly jwtService: JwtService) {
    super();
  }

  private readonly logger = new Logger('Auth-Service');

  async onModuleInit() {
    await this.$connect();
    this.logger.log('DB Connected');
  }

  async signJWT(payload: JWTPayload) {
    return this.jwtService.sign(payload);
  }

  async verifyToken(token: string) {
    try {
      const payload = this.jwtService.verify<JWTPayload>(token);
      if (!payload.id || !payload.email) {
        throw new Error('Invalid user token');
      }
      const user = await this.user.findUnique({
        where: { id: payload.id, isActive: true },
        select: { businessId: true, email: true, role: true },
      });
      if (!user?.businessId || user.email !== payload.email) {
        throw new Error('Invalid user business');
      }
      return { ...payload, businessId: user.businessId, role: user.role };
    } catch {
      throw new HttpException('Invalid token', HttpStatus.UNAUTHORIZED);
    }
  }

  async verifyBusinessRegistrationToken(token: string | undefined) {
    if (!token)
      throw new UnauthorizedException('Invalid business registration token');

    let userId: string;
    try {
      const payload = this.jwtService.verify<{ sub?: string; type?: string }>(
        token,
      );
      if (payload.type !== 'business_registration' || !payload.sub) {
        throw new Error('Invalid registration claims');
      }
      userId = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid business registration token');
    }

    const user = await this.user.findUnique({
      where: { id: userId, isActive: true, businessId: null },
      select: { id: true, name: true, email: true, telephone: true },
    });
    if (!user)
      throw new UnauthorizedException('Invalid business registration token');

    return user;
  }

  async registerUser(registerUserDto: RegisterUserDto, businessId: string) {
    const { email, password } = registerUserDto;

    const exists = await this.user.findUnique({
      where: { email },
    });

    if (exists) {
      throw new HttpException('User already exists', HttpStatus.BAD_REQUEST);
    }

    const hashedPassword = bcrypt.hashSync(password, 10);

    const user = await this.user.create({
      data: {
        ...registerUserDto,
        businessId,
        password: hashedPassword,
      },
    });

    const { password: _, ...rest } = user;

    return {
      user: rest,
      token: await this.signJWT({ ...rest, businessId }),
    };
  }

  async loginUser(loginUserDto: LoginUserDto) {
    const { email, password } = loginUserDto;
    try {
      this.logger.log('Iniciando login');

      const user = await this.user.findUnique({
        where: { email },
      });

      if (!user?.isActive) {
        throw new HttpException('Invalid credentials', HttpStatus.BAD_REQUEST);
      }

      const isValid = bcrypt.compareSync(password, user.password);

      if (!isValid) {
        throw new HttpException('Invalid credentials', HttpStatus.BAD_REQUEST);
      }

      const { password: _, ...rest } = user;

      if (!user.businessId) {
        const token = this.jwtService.sign(
          { sub: user.id, type: 'business_registration' },
          { expiresIn: '15m' },
        );
        return { requiresBusinessRegistration: true, token } as const;
      }

      const token = await this.signJWT({
        ...rest,
        businessId: user.businessId,
      });

      return {
        user: rest,
        token,
      };
    } catch (error: unknown) {
      const details =
        error instanceof Error
          ? (error.stack ?? error.message)
          : 'Unexpected login error';
      this.logger.error(`Error durante el login - ${email}`, details);
      throw error;
    }
  }
}
