import {
  HttpStatus,
  HttpException,
  Injectable,
  Logger,
  OnModuleInit,
  ForbiddenException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';
import { Prisma, PrismaClient, Role } from '@prisma/client';

import { PaginationDto } from '../../common';
import { CreateUserDto, UpdateUserDto } from './dto';
import { userSelect } from './prisma/user.select';
import { CacheService } from '../cache/cache.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { AuthService } from '../auth/auth.service';
import { CompleteProspectDto } from './dto/complete-prospect.dto';

@Injectable()
export class UsersService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('Users-Service');

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly cacheService: CacheService,
    private readonly authService: AuthService,
  ) {
    super();
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database Connected');
  }

  async create(createUserDto: CreateUserDto, businessId: string) {
    try {
      const { employeeNumber, password, ...rest } = createUserDto;

      const existingUserByEmail = await this.user.findUnique({
        where: { email: rest.email },
      });

      if (existingUserByEmail) {
        throw new HttpException(
          'User with this email already exists',
          HttpStatus.BAD_REQUEST,
        );
      }

      const existingEmployee = await this.user.findUnique({
        where: { businessId_employeeNumber: { businessId, employeeNumber } },
      });

      if (existingEmployee) {
        throw new HttpException(
          'Employee number already exists',
          HttpStatus.BAD_REQUEST,
        );
      }

      const user = await this.user.create({
        data: {
          ...rest,
          businessId,
          employeeNumber,
          password: bcrypt.hashSync(password, 10),
        },
        select: userSelect,
      });
      return user;
    } catch (error) {
      if (createUserDto.imagePublicId) {
        try {
          await this.cloudinaryService.deleteImage(createUserDto.imagePublicId);
        } catch (cloudinaryError) {
          this.logger.error('Cloudinary rollback failed', cloudinaryError);
        }
      }

      this.logger.error(error);

      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException('Error creating user', HttpStatus.BAD_REQUEST);
    }
  }

  async completeProspectRegistration(
    prospectId: string,
    dto: CompleteProspectDto,
  ) {
    const prospect = await this.prospect.findUnique({
      where: { id: prospectId },
      select: { email: true, name: true, telephone: true },
    });
    if (!prospect || dto.email !== prospect.email) {
      throw new ForbiddenException('Prospect identity does not match');
    }

    const business = await this.business.findFirst({
      where: { prospectId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    if (!business) {
      throw new ForbiddenException('Business registration required');
    }

    const name = prospect.name.trim();
    const telephone = prospect.telephone?.trim();
    if (!name || !telephone) {
      throw new HttpException(
        'Faltan datos de contacto en el registro inicial.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const user = await this.create(
      { ...dto, name, telephone, role: Role.ADMIN },
      business.id,
    );
    return {
      user,
      access_token: await this.authService.signJWT({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        businessId: business.id,
      }),
    };
  }

  async findByEmail(email: string, businessId: string) {
    const user = await this.user.findUnique({
      where: { email, businessId },
      select: userSelect,
    });

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    return user;
  }

  async findAll(paginationDto: PaginationDto, businessId: string) {
    const { page, limit, search } = paginationDto;

    const where = {
      businessId,
      isActive: true,
      OR: search
        ? [
            {
              name: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            {
              email: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          ]
        : undefined,
    };

    const totalPages = await this.user.count({
      where,
    });
    const lastPage = Math.ceil(totalPages / limit);

    return {
      data: await this.user.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
        select: userSelect,
      }),
      meta: {
        total: totalPages,
        page: page,
        lastPage: lastPage,
      },
    };
  }

  async findOne(id: string, businessId: string) {
    const cacheKey = `user:${businessId}:${id}`;
    const cachedUser =
      await this.cacheService.get<
        Prisma.UserGetPayload<{ select: typeof userSelect }>
      >(cacheKey);

    if (cachedUser) {
      return cachedUser;
    }

    const user = await this.user.findFirst({
      where: {
        id,
        businessId,
        isActive: true,
      },
      select: userSelect,
    });

    if (!user) {
      throw new HttpException(
        `User with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    await this.cacheService.set(cacheKey, user, 300);

    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto, businessId: string) {
    const cacheKey = `user:${businessId}:${id}`;
    const user = await this.findOne(id, businessId);

    const oldImagePublicId = user.imagePublicId;
    const newImagePublicId = updateUserDto.imagePublicId;

    const hasNewImage =
      newImagePublicId && newImagePublicId !== oldImagePublicId;

    if (hasNewImage && oldImagePublicId) {
      try {
        await this.cloudinaryService.deleteImage(oldImagePublicId);
      } catch (err) {
        this.logger.error('Cloudinary delete failed', err);
      }
    }

    const updatedUser = await this.user.update({
      where: { id, businessId },
      data: updateUserDto,
      select: userSelect,
    });

    await this.cacheService.del(cacheKey);

    return updatedUser;
  }

  async remove(id: string, businessId: string) {
    const cacheKey = `user:${businessId}:${id}`;
    const user = await this.findOne(id, businessId);

    if (user.imagePublicId) {
      try {
        await this.cloudinaryService.deleteImage(user.imagePublicId);
      } catch (err) {
        this.logger.error('Cloudinary delete failed', err);
      }
    }

    const deleted = await this.user.update({
      where: { id, businessId },
      data: {
        isActive: false,
        imageUrl: null,
        imagePublicId: null,
      },
      select: userSelect,
    });

    await this.cacheService.del(cacheKey);

    return deleted;
  }
}
