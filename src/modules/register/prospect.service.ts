import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { AuthProvider, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { CreateProspectDto } from './dtos/register-user.dto';

@Injectable()
export class ProspectService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('RegisterService');

  constructor() {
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
      const { password, ...rest } = registerProspect;
      const existingUserByEmail = await this.user.findUnique({
        where: { email: rest.email },
      });

      if (existingUserByEmail) {
        throw new HttpException(
          'User with this email already exists',
          HttpStatus.BAD_REQUEST,
        );
      }

      const user = await this.prospect.create({
        data: {
          ...rest,
          password: bcrypt.hashSync(password, 10),
        },
      });
      return user;
    } catch (error) {
      this.logger.error(error);

      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException('Error creating user', HttpStatus.BAD_REQUEST);
    }
  }
}
