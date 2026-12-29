import {
  HttpStatus,
  HttpException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { CacheService } from '../cache/cache.service';

import { ApiException, CurrentUser, PaginationDto } from '../../common';
import { CreateClientDto, UpdateClientDto } from './dto';

@Injectable()
export class ClientsService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('Clients-MS');

  constructor(private readonly cacheService: CacheService) {
    super();
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database Connected');
  }

  async create(createClientDto: CreateClientDto, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const { email } = createClientDto;

    const existingClient = await this.client.findUnique({
      where: { businessId_userId_email: { businessId, userId, email } },
    });

    if (existingClient) {
      throw new HttpException(
        'Client with this email already exists',
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.assertPriceList(createClientDto.priceListId, businessId);

    try {
      return await this.client.create({
        data: { ...createClientDto, businessId, userId },
      });
    } catch (error) {
      this.logger.error(error);
      throw new HttpException('Error creating client', HttpStatus.BAD_REQUEST);
    }
  }

  async findAll(paginationDto: PaginationDto, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const { page, limit, search } = paginationDto;

    const where = {
      businessId,
      userId,
      isActive: true,
      OR: search
        ? [
            {
              email: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            {
              name: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          ]
        : undefined,
    };

    const totalPages = await this.client.count({ where });

    const lastPage = Math.ceil(totalPages / limit);

    return {
      data: await this.client.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
      }),
      meta: {
        total: totalPages,
        page: page,
        lastPage: lastPage,
      },
    };
  }

  async findOne(id: string, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const cacheKey = `client:${businessId}:${userId}:${id}`;
    const cachedClient = await this.cacheService.get(cacheKey);

    if (cachedClient) {
      return cachedClient;
    }

    const client = await this.client.findFirst({
      where: { id, businessId, userId, isActive: true },
    });

    if (!client) {
      throw new HttpException(
        `Client with id ${id} not found`,
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.cacheService.set(cacheKey, client, 300);

    return client;
  }

  async update(
    id: string,
    updateClientDto: UpdateClientDto,
    user: CurrentUser,
  ) {
    const { businessId, id: userId } = user;
    const cacheKey = `client:${businessId}:${userId}:${id}`;
    await this.findOne(id, user);
    await this.assertPriceList(updateClientDto.priceListId, businessId);

    const client = await this.client.update({
      where: { id, businessId, userId },
      data: updateClientDto,
    });

    await this.cacheService.del(cacheKey);

    return client;
  }

  async remove(id: string, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const cacheKey = `client:${businessId}:${userId}:${id}`;
    await this.findOne(id, user);

    const deleted = await this.client.update({
      where: { id, businessId, userId },
      data: { isActive: false },
    });

    await this.cacheService.del(cacheKey);

    return deleted;
  }

  private async assertPriceList(
    priceListId: string | null | undefined,
    businessId: string,
  ) {
    if (!priceListId) {
      return;
    }

    const priceList = await this.priceList.findFirst({
      where: { id: priceListId, businessId, isActive: true },
      select: { id: true },
    });

    if (!priceList) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'PRICE_LIST_NOT_FOUND',
        'La lista de precio no existe o está desactivada.',
      );
    }
  }
}
