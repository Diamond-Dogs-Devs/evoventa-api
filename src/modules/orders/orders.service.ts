import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';

import { CurrentUser } from '../../common';
import { PrismaClient } from '@prisma/client';

import { ProductsService } from '../products/products.service';

import {
  CreateOrderDto,
  ChangeOrderStatusDto,
  ChangeOrderTypeDto,
  OrderPaginationDto,
} from './dto';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class OrdersService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('OrdersService');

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

  async create(createOrderDto: CreateOrderDto, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const { clientId, orderNumber } = createOrderDto;

    const existingOrderNumber = await this.order.findUnique({
      where: {
        businessId_userId_orderNumber: { businessId, userId, orderNumber },
      },
    });

    if (existingOrderNumber) {
      throw new HttpException(
        `Order with number "${orderNumber}" already exists`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const client = await this.client.findFirst({
      where: { id: clientId, businessId, userId, isActive: true },
      select: { id: true, priceList: { select: { id: true, isActive: true } } },
    });

    if (!client) {
      throw new HttpException('Client not found', HttpStatus.BAD_REQUEST);
    }

    const productIds = createOrderDto.items.map((item) => item.productId);

    const products = await this.productsService.validateProducts(
      productIds,
      businessId,
    );

    // Price list: the client's list when active, otherwise the default one.
    const clientList = client.priceList?.isActive ? client.priceList : null;
    const defaultList = clientList
      ? null
      : await this.priceList.findFirst({
          where: { businessId, isDefault: true, isActive: true },
          select: { id: true },
        });
    const priceListId = clientList?.id ?? defaultList?.id ?? null;

    const listPrices = priceListId
      ? await this.productPrice.findMany({
          where: { priceListId, productId: { in: productIds } },
          select: { productId: true, price: true },
        })
      : [];
    const priceByProduct = new Map(
      listPrices.map(({ productId, price }) => [productId, price]),
    );

    // Products without a price in the list use salePrice (default list price).
    const unitPrice = (productId: string): number => {
      const product = products.find((product) => product.id === productId);

      if (!product) {
        throw new HttpException(
          `Product ${productId} not found`,
          HttpStatus.BAD_REQUEST,
        );
      }

      return priceByProduct.get(productId) ?? product.salePrice;
    };

    const totalAmount = createOrderDto.items.reduce(
      (acc, orderItem) =>
        acc + unitPrice(orderItem.productId) * orderItem.quantity,
      0,
    );

    const totalItems = createOrderDto.items.reduce((acc, orderItem) => {
      return acc + orderItem.quantity;
    }, 0);

    try {
      const order = await this.order.create({
        data: {
          orderNumber,
          totalAmount,
          totalItems,
          clientId,
          userId,
          businessId,
          priceListId,

          OrderItem: {
            createMany: {
              data: createOrderDto.items.map((orderItem) => ({
                price: unitPrice(orderItem.productId),
                productId: orderItem.productId,
                quantity: orderItem.quantity,
              })),
            },
          },
        },

        include: {
          OrderItem: {
            select: {
              price: true,
              quantity: true,
              productId: true,
            },
          },
        },
      });

      return {
        ...order,

        OrderItem: order.OrderItem.map((orderItem) => ({
          ...orderItem,

          name: products.find((product) => product.id === orderItem.productId)
            ?.name,
        })),
      };
    } catch (error) {
      this.logger.error(error);

      throw new HttpException('Error creating order', HttpStatus.BAD_REQUEST);
    }
  }

  async findAll(orderPaginationDto: OrderPaginationDto, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const { page, limit, search } = orderPaginationDto;

    const where = {
      businessId,
      userId,
      status: orderPaginationDto.status,
      type: orderPaginationDto.type,
      OR: search
        ? [
            {
              orderNumber: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          ]
        : undefined,
    };

    const totalPages = await this.order.count({
      where,
    });

    const lastPage = Math.ceil(totalPages / limit);

    return {
      data: await this.order.findMany({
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

  async findOne(id: string, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const cacheKey = `order:${businessId}:${userId}:${id}`;

    const cachedOrder = await this.cacheService.get(cacheKey);

    if (cachedOrder) {
      return cachedOrder;
    }

    const order = await this.order.findFirst({
      where: { id, businessId, userId },
      include: {
        OrderItem: {
          select: {
            price: true,
            quantity: true,
            productId: true,
          },
        },
      },
    });

    if (!order) {
      throw new HttpException(
        `Order with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const productIds = order.OrderItem.map((item) => item.productId);

    const products = await this.productsService.validateProducts(
      productIds,
      businessId,
    );

    const response = {
      ...order,

      OrderItem: order.OrderItem.map((orderItem) => ({
        ...orderItem,

        name: products.find((product) => product.id === orderItem.productId)
          ?.name,
      })),
    };

    await this.cacheService.set(cacheKey, response, 300);

    return response;
  }

  async changeOrderStatus(
    changeOrderStatusDto: ChangeOrderStatusDto,
    user: CurrentUser,
  ) {
    const { businessId, id: userId } = user;
    const { id, status } = changeOrderStatusDto;
    const cacheKey = `order:${businessId}:${userId}:${id}`;

    const order = await this.order.findUnique({
      where: { id, businessId, userId },
    });

    if (!order) {
      throw new HttpException(
        `Order with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (order.status === status) {
      return order;
    }

    const updated = await this.order.update({
      where: { id, businessId, userId },
      data: { status },
    });

    await this.cacheService.del(cacheKey);

    return updated;
  }

  async deleteOrder(id: string, isAdmin: boolean, user: CurrentUser) {
    const { businessId, id: userId } = user;
    const cacheKey = `order:${businessId}:${userId}:${id}`;
    const order = await this.order.findUnique({
      where: { id, businessId, userId },
    });

    if (!order) {
      throw new HttpException(
        `Order with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (order.type === 'QUOTATION') {
      await this.order.delete({
        where: { id, businessId, userId },
      });

      await this.cacheService.del(cacheKey);

      return {
        message: 'Quotation deleted successfully',
      };
    }

    if (order.type === 'ORDER') {
      if (!isAdmin) {
        throw new HttpException(
          'Only admins can delete orders',
          HttpStatus.FORBIDDEN,
        );
      }

      await this.order.update({
        where: { id, businessId, userId },
        data: {
          isActive: false,
        },
      });

      await this.cacheService.del(cacheKey);

      return {
        message: 'Order cancelled successfully',
      };
    }

    throw new HttpException('Invalid order type', HttpStatus.BAD_REQUEST);
  }

  async changeOrderType(
    changeOrderTypeDto: ChangeOrderTypeDto,
    user: CurrentUser,
  ) {
    const { businessId, id: userId } = user;
    const { id, type } = changeOrderTypeDto;
    const cacheKey = `order:${businessId}:${userId}:${id}`;
    const order = await this.order.findUnique({
      where: { id, businessId, userId },
    });

    if (!order) {
      throw new HttpException(
        `Order with id ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    const updated = await this.order.update({
      where: { id, businessId, userId },
      data: {
        type,
      },
    });

    await this.cacheService.del(cacheKey);

    return updated;
  }
}
