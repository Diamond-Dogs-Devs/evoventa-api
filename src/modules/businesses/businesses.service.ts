import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  Prisma,
  PrismaClient,
  RegistrationStatus,
  RegistrationStep,
} from '@prisma/client';
import { userSelect } from '../users/prisma/user.select';
import type { BusinessRegistrationUser } from './guards/business-creation.guard';
import { PaginationDto } from '../../common';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { ensureDefaultPriceList } from '../price-lists/helpers/default-price-list';

@Injectable()
export class BusinessesService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger(BusinessesService.name);

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database Connected');
  }

  private async ensureProspectExists(id: string) {
    const prospect = await this.prospect.findUnique({ where: { id } });
    if (!prospect) {
      throw new NotFoundException(`Prospect with id ${id} not found`);
    }
  }

  async create(prospectId: string, dto: CreateBusinessDto) {
    await this.ensureProspectExists(prospectId);
    return this.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: { ...dto, prospectId },
      });
      await ensureDefaultPriceList(tx, business.id);
      return business;
    });
  }

  async completeRegistration(
    user: BusinessRegistrationUser,
    dto: CreateBusinessDto,
  ) {
    return this.$transaction(async (tx) => {
      const prospect = await tx.prospect.upsert({
        where: { email: user.email },
        update: {},
        create: {
          email: user.email,
          name: user.name,
          telephone: user.telephone,
          registrationStatus: RegistrationStatus.COMPLETED,
          currentStep: RegistrationStep.COMPLETED,
          completedAt: new Date(),
        },
      });

      const business = await tx.business.create({
        data: { ...dto, prospectId: prospect.id },
      });
      await ensureDefaultPriceList(tx, business.id);
      const updated = await tx.user.updateMany({
        where: {
          id: user.id,
          email: user.email,
          isActive: true,
          businessId: null,
        },
        data: { businessId: business.id },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Business registration is no longer pending',
        );
      }

      return {
        business,
        user: await tx.user.findUniqueOrThrow({
          where: { id: user.id },
          select: userSelect,
        }),
      };
    });
  }

  async findAll(prospectId: string, { page, limit, search }: PaginationDto) {
    const where: Prisma.BusinessWhereInput = search
      ? { prospectId, name: { contains: search, mode: 'insensitive' } }
      : { prospectId };
    const total = await this.business.count({ where });

    return {
      data: await this.business.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      meta: { total, page, lastPage: Math.ceil(total / limit) },
    };
  }

  async findOne(prospectId: string, id: string) {
    const business = await this.business.findFirst({
      where: { id, prospectId },
    });
    if (!business) {
      throw new NotFoundException(`Business with id ${id} not found`);
    }
    return business;
  }

  async update(prospectId: string, id: string, dto: UpdateBusinessDto) {
    await this.findOne(prospectId, id);
    return this.business.update({ where: { id, prospectId }, data: dto });
  }

  async remove(prospectId: string, id: string) {
    await this.findOne(prospectId, id);
    return this.business.delete({ where: { id, prospectId } });
  }
}
