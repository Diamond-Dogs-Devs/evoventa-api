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

  async create(prospectId: string, dto: CreateBusinessDto) {
    await this.ensureProspectExists(prospectId);
    return this.business.create({ data: { ...dto, prospectId } });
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
