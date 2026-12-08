import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';

import { Prisma, PrismaClient } from '@prisma/client';
import { ProductsService } from '../products/products.service';

import { PaginationDto } from '../../common';

import { CreateInventoryDto, UpdateInventoryDto } from './dto';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class InventoryService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('InventoryService');

  constructor(
    private readonly productsService: ProductsService,
    private readonly cacheService: CacheService,
  ) {
    super();
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database Connected');
  }

  async createInventory(
    createInventoryDto: CreateInventoryDto,
    businessId: string,
  ) {
    const { code, name, description, items } = createInventoryDto;

    const existingCode = await this.inventory.findUnique({
      where: { businessId_code: { businessId, code } },
    });

    if (existingCode) {
      throw new HttpException(
        `Inventory with code "${code}" already exists`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const invalidItems = items.filter(
      (item) => item.criticalStock > item.lowStock,
    );

    if (invalidItems.length > 0) {
      throw new HttpException(
        'criticalStock cannot be greater than lowStock',
        HttpStatus.BAD_REQUEST,
      );
    }

    const productIds = items.map((item) => item.productId);

    const products = await this.productsService.validateProducts(
      productIds,
      businessId,
    );

    const notFound = items.filter(
      (item) => !products.some((product) => product.id === item.productId),
    );

    if (notFound.length > 0) {
      throw new HttpException(
        `Products not found: ${notFound.map((item) => item.productId).join(', ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const inventory = await this.inventory.create({
        data: {
          businessId,
          code,
          name,
          description,
          InventoryItem: {
            createMany: {
              data: items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                lowStock: item.lowStock,
                criticalStock: item.criticalStock,
              })),
            },
          },
        },
        include: {
          InventoryItem: {
            select: {
              productId: true,
              quantity: true,
              lowStock: true,
              criticalStock: true,
            },
          },
        },
      });

      return {
        ...inventory,
        InventoryItem: inventory.InventoryItem.map((inventoryItem) => ({
          ...inventoryItem,
          name: products.find(
            (product) => product.id === inventoryItem.productId,
          )?.name,
        })),
      };
    } catch (error) {
      this.logger.error(error);

      throw new HttpException(
        'Error creating inventory',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async findAllInventories(paginationDto: PaginationDto, businessId: string) {
    const { page, limit, search } = paginationDto;

    const where = {
      businessId,
      isActive: true,
      OR: search
        ? [
            {
              code: {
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

    const totalPages = await this.inventory.count({
      where,
    });

    const lastPage = Math.ceil(totalPages / limit);

    return {
      data: await this.inventory.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
      }),

      meta: {
        total: totalPages,
        page,
        lastPage,
      },
    };
  }

  async findOne(id: string, businessId: string) {
    const cacheKey = `inventory:${businessId}:${id}`;

    const cachedInventory = await this.cacheService.get(cacheKey);

    if (cachedInventory) {
      return cachedInventory;
    }

    const inventory = await this.inventory.findFirst({
      where: {
        id,
        businessId,
        isActive: true,
      },
      include: {
        InventoryItem: true,
      },
    });

    if (!inventory) {
      throw new HttpException(
        `Inventory with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    await this.cacheService.set(cacheKey, inventory, 300);

    return inventory;
  }

  async updateInventory(
    id: string,
    updateInventoryDto: UpdateInventoryDto,
    businessId: string,
  ) {
    const { code, name, description, items } = updateInventoryDto;

    if (items?.length) {
      const invalidItems = items.filter(
        (item) => item.criticalStock > item.lowStock,
      );

      if (invalidItems.length > 0) {
        throw new HttpException(
          'criticalStock cannot be greater than lowStock',
          HttpStatus.BAD_REQUEST,
        );
      }

      const productIds = items.map((item) => item.productId);

      await this.productsService.validateProducts(productIds, businessId);
    }

    const updated = await this.inventory
      .update({
        where: { id, businessId, isActive: true },
        data: {
          code,
          name,
          description,
          InventoryItem: items
            ? {
                deleteMany: {
                  productId: { notIn: items.map((item) => item.productId) },
                },
                upsert: items.map(({ productId, ...stock }) => ({
                  where: {
                    productId_inventoryId: { productId, inventoryId: id },
                  },
                  update: stock,
                  create: { productId, ...stock },
                })),
              }
            : undefined,
        },
        include: {
          InventoryItem: true,
        },
      })
      .catch((error: unknown) => this.handleWriteError(error, id));

    await this.cacheService.del(`inventory:${businessId}:${id}`);

    return updated;
  }

  async deleteInventory(id: string, businessId: string) {
    const deleted = await this.inventory
      .update({
        where: { id, businessId, isActive: true },
        data: {
          isActive: false,
        },
      })
      .catch((error: unknown) => this.handleWriteError(error, id));

    await this.cacheService.del(`inventory:${businessId}:${id}`);

    return deleted;
  }

  private handleWriteError(error: unknown, id: string): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw new HttpException(
        `Inventory with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    throw error;
  }
}
