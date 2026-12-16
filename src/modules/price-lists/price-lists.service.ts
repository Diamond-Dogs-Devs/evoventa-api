import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

import { CreatePriceListDto, UpdatePriceListDto } from './dto';
import { ensureDefaultPriceList } from './helpers/default-price-list';

@Injectable()
export class PriceListsService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('PriceLists-Service');

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database connected');
  }

  async create(dto: CreatePriceListDto, businessId: string) {
    await ensureDefaultPriceList(this, businessId);
    await this.assertNameAvailable(businessId, dto.name);

    return this.priceList.create({
      data: { businessId, name: dto.name },
    });
  }

  async findAll(businessId: string) {
    await ensureDefaultPriceList(this, businessId);

    return this.priceList.findMany({
      where: { businessId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async findOne(id: string, businessId: string) {
    const priceList = await this.priceList.findFirst({
      where: { id, businessId },
    });

    if (!priceList) {
      throw new HttpException(
        `Price list with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    return priceList;
  }

  async update(id: string, dto: UpdatePriceListDto, businessId: string) {
    const priceList = await this.findOne(id, businessId);

    if (dto.name !== undefined && dto.name !== priceList.name) {
      await this.assertNameAvailable(businessId, dto.name);
    }

    if (dto.isActive === false && priceList.isDefault) {
      throw new HttpException(
        'The default price list cannot be deactivated',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.$transaction(async (tx) => {
      if (dto.isActive === false) {
        await tx.client.updateMany({
          where: { businessId, priceListId: id },
          data: { priceListId: null },
        });
      }

      return tx.priceList.update({ where: { id }, data: dto });
    });
  }

  async remove(id: string, businessId: string) {
    return this.update(id, { isActive: false }, businessId);
  }

  private async assertNameAvailable(businessId: string, name: string) {
    const existing = await this.priceList.findUnique({
      where: { businessId_name: { businessId, name } },
    });

    if (existing) {
      throw new HttpException(
        `Price list "${name}" already exists`,
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
