import { expect, mock, test } from 'bun:test';
import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InventoryService } from 'src/modules/inventory/inventory.service';

const businessId = 'business-1';
const otherBusinessId = 'business-2';
const id = 'inventory-1';
const item = { productId: 'p1', quantity: 10, lowStock: 5, criticalStock: 2 };
const dto = {
  code: 'MAIN',
  name: 'Main warehouse',
  description: 'Inventory',
  items: [item],
};
const inventory = { id, businessId, InventoryItem: [item] };

function setup() {
  const create = mock(async () => inventory);
  const findUnique = mock(async (): Promise<typeof inventory | null> => null);
  const count = mock(async () => 1);
  const findMany = mock(async () => [inventory]);
  const findFirst = mock(async (): Promise<typeof inventory | null> => null);
  const update = mock(async (_args: Prisma.InventoryUpdateArgs) => inventory);
  const get = mock(
    async (_key: string): Promise<typeof inventory | null> => null,
  );
  const set = mock(async () => undefined);
  const del = mock(async () => undefined);
  const validateProducts = mock(async () => [
    { id: item.productId, name: 'Item' },
  ]);
  const service = Object.assign(Object.create(InventoryService.prototype), {
    inventory: { create, findUnique, count, findMany, findFirst, update },
    cacheService: { get, set, del },
    productsService: { validateProducts },
    logger: { error: mock() },
  }) as InventoryService;

  return {
    service,
    create,
    findUnique,
    count,
    findMany,
    findFirst,
    update,
    get,
    set,
    del,
    validateProducts,
  };
}

test('[OK] creates an inventory and checks its code within the authenticated business', async () => {
  const { service, findUnique, create, validateProducts } = setup();

  const result = await service.createInventory(dto, businessId);

  expect(findUnique).toHaveBeenCalledWith({
    where: { businessId_code: { businessId, code: dto.code } },
  });
  expect(validateProducts).toHaveBeenCalledWith([item.productId], businessId);
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ businessId, code: dto.code }),
    }),
  );
  expect(result.InventoryItem).toEqual([{ ...item, name: 'Item' }]);
});

test('[ERROR] rejects a code already used within the same business', async () => {
  const { service, findUnique, create } = setup();
  findUnique.mockResolvedValueOnce(inventory);

  await expect(service.createInventory(dto, businessId)).rejects.toThrow(
    'already exists',
  );
  expect(create).not.toHaveBeenCalled();
});

test('[ERROR] rejects products outside the authenticated business', async () => {
  const { service, create, update, validateProducts } = setup();
  const error = new HttpException(
    'Some products were not found',
    HttpStatus.BAD_REQUEST,
  );
  validateProducts.mockRejectedValue(error);

  await expect(service.createInventory(dto, businessId)).rejects.toBe(error);
  await expect(
    service.updateInventory(id, { items: [item] }, businessId),
  ).rejects.toBe(error);
  expect(create).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

test('[OK] applies the same company and search filters to inventory rows and totals', async () => {
  const { service, count, findMany } = setup();
  const where = {
    businessId,
    isActive: true,
    OR: [
      { code: { contains: 'main', mode: 'insensitive' } },
      { name: { contains: 'main', mode: 'insensitive' } },
    ],
  };

  const result = await service.findAllInventories(
    { page: 1, limit: 10, search: 'main' },
    businessId,
  );

  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith({ skip: 0, take: 10, where });
  expect(result).toEqual({
    data: [inventory],
    meta: { total: 1, page: 1, lastPage: 1 },
  });
});

test('[OK] looks up and caches inventory details within the authenticated business', async () => {
  const { service, findFirst, get, set } = setup();
  findFirst.mockResolvedValueOnce(inventory);

  expect(await service.findOne(id, businessId)).toBe(inventory);
  expect(findFirst).toHaveBeenCalledWith({
    where: { id, businessId, isActive: true },
    include: { InventoryItem: true },
  });
  expect(set).toHaveBeenCalledWith(
    `inventory:${businessId}:${id}`,
    inventory,
    300,
  );
  get.mockResolvedValueOnce(inventory);
  expect(await service.findOne(id, businessId)).toBe(inventory);
  expect(findFirst).toHaveBeenCalledTimes(1);
});

test('[ERROR] another business cannot read the inventory through a populated cache', async () => {
  const { service, findFirst, get } = setup();
  get.mockImplementation(async (key) =>
    key === `inventory:${businessId}:${id}` ? inventory : null,
  );

  await expect(service.findOne(id, otherBusinessId)).rejects.toMatchObject({
    status: HttpStatus.NOT_FOUND,
  });
  expect(get).toHaveBeenCalledWith(`inventory:${otherBusinessId}:${id}`);
  expect(findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id, businessId: otherBusinessId, isActive: true },
    }),
  );
});

test('[OK] scopes inventory and item updates to the business in a single write', async () => {
  const { service, update, validateProducts, del } = setup();
  const { productId, ...stock } = item;

  await service.updateInventory(
    id,
    { name: 'Updated', items: [item] },
    businessId,
  );

  expect(validateProducts).toHaveBeenCalledWith([productId], businessId);
  expect(update).toHaveBeenCalledWith({
    where: { id, businessId, isActive: true },
    data: {
      code: undefined,
      name: 'Updated',
      description: undefined,
      InventoryItem: {
        deleteMany: { productId: { notIn: [productId] } },
        upsert: [
          {
            where: { productId_inventoryId: { productId, inventoryId: id } },
            update: stock,
            create: item,
          },
        ],
      },
    },
    include: { InventoryItem: true },
  });
  expect(del).toHaveBeenCalledWith(`inventory:${businessId}:${id}`);
});

test('[OK] deactivates inventory and invalidates the cache within the business', async () => {
  const { service, update, del } = setup();

  await service.deleteInventory(id, businessId);

  expect(update).toHaveBeenCalledWith({
    where: { id, businessId, isActive: true },
    data: { isActive: false },
  });
  expect(del).toHaveBeenCalledWith(`inventory:${businessId}:${id}`);
});

test('[ERROR] scoped edits and deactivation return 404 when the inventory belongs to another business', async () => {
  const { service, update, del } = setup();
  update.mockRejectedValue(
    new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: Prisma.prismaVersion.client,
    }),
  );
  const where = { id, businessId: otherBusinessId, isActive: true };

  await expect(
    service.updateInventory(id, { name: 'Updated' }, otherBusinessId),
  ).rejects.toMatchObject({ status: HttpStatus.NOT_FOUND });
  await expect(
    service.deleteInventory(id, otherBusinessId),
  ).rejects.toMatchObject({ status: HttpStatus.NOT_FOUND });
  expect(update).toHaveBeenCalledTimes(2);
  for (const [args] of update.mock.calls) {
    expect(args.where).toEqual(where);
  }
  expect(del).not.toHaveBeenCalled();
});
