import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PaginationDto } from '../../common';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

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

  async create(dto: CreateBusinessDto) {
    await this.ensureProspectExists(dto.prospectId);
    return this.business.create({ data: dto });
  }

  async findAll({ page, limit, search }: PaginationDto) {
    const where: Prisma.BusinessWhereInput = search
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};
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

  async findOne(id: string) {
    const business = await this.business.findUnique({ where: { id } });
    if (!business) {
      throw new NotFoundException(`Business with id ${id} not found`);
    }
    return business;
  }

  async update(id: string, dto: UpdateBusinessDto) {
    await this.findOne(id);
    if (dto.prospectId !== undefined) {
      await this.ensureProspectExists(dto.prospectId);
    }
    return this.business.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.business.delete({ where: { id } });
  }
}
