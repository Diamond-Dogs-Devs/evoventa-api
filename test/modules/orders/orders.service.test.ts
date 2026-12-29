import { expect, mock, test } from 'bun:test';
import { OrderStatus, OrderType } from '@prisma/client';
import type { CurrentUser } from 'src/common';
import { OrdersService } from 'src/modules/orders/orders.service';

const user: CurrentUser = {
  id: 'seller-1',
  businessId: 'business-1',
  name: 'Ada',
  email: 'ada@example.com',
  role: 'USER',
};
const scope = { businessId: user.businessId, userId: user.id };
const dto = {
  orderNumber: 'O1',
  clientId: 'client-1',
  items: [{ productId: 'product-1', quantity: 2 }],
};

type ClientRow = {
  id: string;
  priceList: { id: string; isActive: boolean } | null;
} | null;

function setup(
  clientId: string | null = dto.clientId,
  priceList: { id: string; isActive: boolean } | null = null,
  listPrices: { productId: string; price: number }[] = [],
) {
  const findClient = mock(
    async (): Promise<ClientRow> =>
      clientId ? { id: clientId, priceList } : null,
  );
  const findList = mock(
    async () => ({ id: 'default-list' }) as { id: string } | null,
  );
  const findListPrices = mock(async () => listPrices);
  const findFirst = mock(async () => null);
  const count = mock(async () => 0);
  const findMany = mock(async () => []);
  const create = mock(async () => ({ OrderItem: [] }));
  const get = mock(async () => null);
  const validateProducts = mock(async () => [
    { id: 'product-1', salePrice: 25 },
  ]);
  const service = Object.assign(Object.create(OrdersService.prototype), {
    order: { findUnique: async () => null, findFirst, count, findMany, create },
    client: { findFirst: findClient },
    priceList: { findFirst: findList },
    productPrice: { findMany: findListPrices },
    cacheService: { get },
    productsService: { validateProducts },
  }) as OrdersService;
  return {
    service,
    findClient,
    findList,
    findListPrices,
    findFirst,
    count,
    findMany,
    create,
    get,
    validateProducts,
  };
}

test('[OK] creates orders with both IDs and validates scoped clients and products', async () => {
  const { service, findClient, create, validateProducts } = setup();
  await service.create(dto, user);
  expect(findClient).toHaveBeenCalledWith({
    where: { id: dto.clientId, ...scope, isActive: true },
    select: {
      id: true,
      priceList: { select: { id: true, isActive: true } },
    },
  });
  expect(validateProducts).toHaveBeenCalledWith(['product-1'], user.businessId);
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        ...scope,
        clientId: dto.clientId,
        totalAmount: 50,
        totalItems: 2,
      }),
    }),
  );
});

const listFilter = (priceListId: string) => ({
  where: { priceListId, productId: { in: ['product-1'] } },
  select: { productId: true, price: true },
});

test("[OK] prices the order from the client's active price list and stores priceListId", async () => {
  const { service, create, findList, findListPrices } = setup(
    dto.clientId,
    { id: 'list-vip', isActive: true },
    [{ productId: 'product-1', price: 18 }],
  );
  await service.create(dto, user);
  expect(findList).not.toHaveBeenCalled();
  expect(findListPrices).toHaveBeenCalledWith(listFilter('list-vip'));
  const [args] = create.mock.calls[0] as unknown as [
    { data: Record<string, unknown> },
  ];
  expect(args.data).toMatchObject({
    priceListId: 'list-vip',
    totalAmount: 36,
  });
  expect(args.data.OrderItem).toEqual({
    createMany: {
      data: [{ price: 18, productId: 'product-1', quantity: 2 }],
    },
  });
});

test('[OK] falls back to the default list when the client has no list or it is inactive', async () => {
  const { service, create, findList, findListPrices } = setup(
    dto.clientId,
    { id: 'list-old', isActive: false },
    [{ productId: 'product-1', price: 22 }],
  );
  await service.create(dto, user);
  expect(findList).toHaveBeenCalledWith({
    where: { businessId: user.businessId, isDefault: true, isActive: true },
    select: { id: true },
  });
  expect(findListPrices).toHaveBeenCalledWith(listFilter('default-list'));
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        priceListId: 'default-list',
        totalAmount: 44,
      }),
    }),
  );
});

test('[OK] uses salePrice for products with no price in the list', async () => {
  const { service, create } = setup(
    dto.clientId,
    { id: 'list-vip', isActive: true },
    [],
  );
  await service.create(dto, user);
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        priceListId: 'list-vip',
        totalAmount: 50,
      }),
    }),
  );
});

test('[OK] stores a null priceListId and uses salePrice when no list exists', async () => {
  const { service, create, findListPrices, findList } = setup();
  findList.mockResolvedValue(null);
  await service.create(dto, user);
  expect(findListPrices).not.toHaveBeenCalled();
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ priceListId: null, totalAmount: 50 }),
    }),
  );
});

test('[ERROR] rejects order creation with a client outside the seller scope', async () => {
  const { service, create } = setup(null);
  await expect(service.create(dto, user)).rejects.toThrow('Client not found');
  expect(create).not.toHaveBeenCalled();
});

test('[OK] scopes order rows and totals alongside status and type', async () => {
  const { service, count, findMany } = setup();
  const filters = {
    page: 1,
    limit: 10,
    status: OrderStatus.PAID,
    type: OrderType.ORDER,
  };
  await service.findAll(filters, user);
  const where = expect.objectContaining({
    ...scope,
    status: filters.status,
    type: filters.type,
  });
  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith({ where, skip: 0, take: 10 });
});

test('[ERROR] order detail is inaccessible outside the business and seller', async () => {
  const { service, findFirst, get, validateProducts } = setup();
  await expect(service.findOne('order-1', user)).rejects.toThrow('not found');
  expect(get).toHaveBeenCalledWith('order:business-1:seller-1:order-1');
  expect(findFirst).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: 'order-1', ...scope } }),
  );
  expect(validateProducts).not.toHaveBeenCalled();
});

test('[OK] caches order details by seller and scopes status, type and deletion', async () => {
  const { service } = setup();
  const order = {
    id: 'order-1',
    ...scope,
    status: OrderStatus.PENDING,
    type: OrderType.ORDER,
    OrderItem: [{ productId: 'product-1', price: 25, quantity: 2 }],
  };
  const findUnique = mock(async () => order);
  const update = mock(async () => order);
  const set = mock(async () => undefined);
  const del = mock(async () => undefined);
  Object.assign(service, {
    order: { findFirst: async () => order, findUnique, update },
    cacheService: { get: async () => null, set, del },
  });

  await expect(service.findOne(order.id, user)).resolves.toMatchObject(scope);
  expect(set).toHaveBeenCalledWith(
    'order:business-1:seller-1:order-1',
    expect.objectContaining(scope),
    300,
  );
  await service.changeOrderStatus(
    { id: order.id, status: OrderStatus.PAID },
    user,
  );
  await service.changeOrderType(
    { id: order.id, type: OrderType.QUOTATION },
    user,
  );
  await service.deleteOrder(order.id, true, user);

  const where = { id: order.id, ...scope };
  expect(findUnique).toHaveBeenCalledWith({ where });
  expect(update).toHaveBeenNthCalledWith(1, {
    where,
    data: { status: OrderStatus.PAID },
  });
  expect(update).toHaveBeenNthCalledWith(2, {
    where,
    data: { type: OrderType.QUOTATION },
  });
  expect(update).toHaveBeenNthCalledWith(3, {
    where,
    data: { isActive: false },
  });
  expect(del).toHaveBeenCalledWith('order:business-1:seller-1:order-1');
});

test('[ERROR] rejects all mutations against an order outside the seller scope', async () => {
  const { service } = setup();
  const id = 'order-1';
  await expect(
    service.changeOrderStatus({ id, status: OrderStatus.PAID }, user),
  ).rejects.toThrow('not found');
  await expect(
    service.changeOrderType({ id, type: OrderType.QUOTATION }, user),
  ).rejects.toThrow('not found');
  await expect(service.deleteOrder(id, true, user)).rejects.toThrow(
    'not found',
  );
});
