import { beforeEach, expect, mock, test } from 'bun:test';
import { ProductsService } from 'src/modules/products/products.service';

const businessId = 'business-1';
const defaultListId = '11111111-1111-4111-8111-111111111111';
const listA = '22222222-2222-4222-8222-222222222222';
const listB = '33333333-3333-4333-8333-333333333333';
const pricesInclude = {
  prices: { select: { priceListId: true, price: true } },
};
const dto = {
  barcode: '123',
  name: 'Item',
  purchasePrice: 10,
  salePrice: 20,
  brand: 'Acme',
};

type Tx = ReturnType<typeof buildTx>;

function buildTx(validLists = 0) {
  return {
    product: {
      create: mock(async () => ({ id: 'p1', brand: 'Acme', salePrice: 20 })),
      update: mock(async () => ({ id: 'p1', salePrice: 30 })),
      findUniqueOrThrow: mock(async () => ({ id: 'p1', prices: [] })),
    },
    brand: { createMany: mock(async () => ({ count: 1 })) },
    priceList: {
      findFirst: mock(async () => ({ id: defaultListId })),
      create: mock(async () => ({ id: defaultListId })),
      count: mock(async () => validLists),
    },
    productPrice: { upsert: mock(async () => ({})) },
  };
}

function setup(validLists = 0) {
  const tx: Tx = buildTx(validLists);
  const count = mock(async () => 0);
  const findMany = mock(async () => []);
  const findBrands = mock(async () => []);
  const findFirst = mock(async () => null);
  const get = mock(async () => null);
  const service = Object.assign(Object.create(ProductsService.prototype), {
    product: { count, findMany, findFirst, findUnique: async () => null },
    brand: { findMany: findBrands },
    cacheService: { get },
    logger: { error: () => undefined, log: () => undefined },
    $transaction: (operation: (tx: Tx) => unknown) => operation(tx),
  }) as ProductsService;
  return { service, tx, count, findMany, findBrands, findFirst, get };
}

let ctx: ReturnType<typeof setup>;
beforeEach(() => {
  ctx = setup();
});

test('[OK] creates the product and catalog brand in the authenticated business', async () => {
  const { service, tx } = ctx;
  await service.create(dto, businessId);
  expect(tx.product.create).toHaveBeenCalledWith({
    data: { ...dto, businessId },
  });
  expect(tx.brand.createMany).toHaveBeenCalledWith({
    data: [{ businessId, name: 'Acme', normalizedName: 'acme' }],
    skipDuplicates: true,
  });
});

test('[OK] create upserts the default list row from salePrice and returns the product with prices', async () => {
  const { service, tx } = ctx;
  const result = await service.create(dto, businessId);
  expect(tx.productPrice.upsert).toHaveBeenCalledTimes(1);
  expect(tx.productPrice.upsert).toHaveBeenCalledWith({
    where: {
      productId_priceListId: { productId: 'p1', priceListId: defaultListId },
    },
    create: { productId: 'p1', priceListId: defaultListId, price: 20 },
    update: { price: 20 },
  });
  expect(tx.product.findUniqueOrThrow).toHaveBeenCalledWith({
    where: { id: 'p1' },
    include: pricesInclude,
  });
  expect(result).toEqual({ id: 'p1', prices: [] });
});

test('[OK] create creates the default price list when the business has none', async () => {
  const { service, tx } = ctx;
  tx.priceList.findFirst.mockResolvedValue(null as never);
  await service.create(dto, businessId);
  expect(tx.priceList.create).toHaveBeenCalledWith({
    data: { businessId, name: 'Lista 1', isDefault: true },
  });
});

test('[OK] create stores extra list prices without sending them to the product row', async () => {
  const { service, tx } = setup(2);
  await service.create(
    {
      ...dto,
      prices: [
        { priceListId: listA, price: 18 },
        { priceListId: listB, price: 15.5 },
      ],
    },
    businessId,
  );
  expect(tx.product.create).toHaveBeenCalledWith({
    data: { ...dto, businessId },
  });
  expect(tx.priceList.count).toHaveBeenCalledWith({
    where: { id: { in: [listA, listB] }, businessId, isActive: true },
  });
  expect(tx.productPrice.upsert).toHaveBeenCalledTimes(3);
  expect(tx.productPrice.upsert).toHaveBeenCalledWith({
    where: { productId_priceListId: { productId: 'p1', priceListId: listA } },
    create: { productId: 'p1', priceListId: listA, price: 18 },
    update: { price: 18 },
  });
  expect(tx.productPrice.upsert).toHaveBeenCalledWith({
    where: { productId_priceListId: { productId: 'p1', priceListId: listB } },
    create: { productId: 'p1', priceListId: listB, price: 15.5 },
    update: { price: 15.5 },
  });
});

test('[ERROR] create rejects duplicated price lists in prices', async () => {
  const { service, tx } = setup(1);
  await expect(
    service.create(
      {
        ...dto,
        prices: [
          { priceListId: listA, price: 1 },
          { priceListId: listA, price: 2 },
        ],
      },
      businessId,
    ),
  ).rejects.toThrow('Hay una lista repetida en los precios del producto.');
  expect(tx.productPrice.upsert).not.toHaveBeenCalled();
});

test('[ERROR] create rejects a price for the default list id', async () => {
  const { service, tx } = ctx;
  await expect(
    service.create(
      { ...dto, prices: [{ priceListId: defaultListId, price: 5 }] },
      businessId,
    ),
  ).rejects.toThrow('El precio de la lista predeterminada se define con el precio de venta.');
  expect(tx.productPrice.upsert).not.toHaveBeenCalled();
});

test('[ERROR] create rejects lists from another business or inactive', async () => {
  const { service, tx } = setup(0);
  await expect(
    service.create(
      { ...dto, prices: [{ priceListId: listA, price: 5 }] },
      businessId,
    ),
  ).rejects.toThrow('Alguna lista de precio no existe o está desactivada.');
  expect(tx.priceList.count).toHaveBeenCalledWith({
    where: { id: { in: [listA] }, businessId, isActive: true },
  });
  expect(tx.productPrice.upsert).not.toHaveBeenCalled();
});

test('[OK] update upserts the default list row when salePrice changes', async () => {
  const { service, tx } = ctx;
  Object.assign(service, {
    cacheService: {
      get: async () => ({ id: 'p1', imagePublicId: null }),
      del: async () => undefined,
    },
  });
  await service.update('p1', { salePrice: 30 }, businessId);
  expect(tx.productPrice.upsert).toHaveBeenCalledTimes(1);
  expect(tx.productPrice.upsert).toHaveBeenCalledWith({
    where: {
      productId_priceListId: { productId: 'p1', priceListId: defaultListId },
    },
    create: { productId: 'p1', priceListId: defaultListId, price: 30 },
    update: { price: 30 },
  });
});

test('[OK] update without salePrice nor prices leaves prices untouched', async () => {
  const { service, tx } = ctx;
  Object.assign(service, {
    cacheService: {
      get: async () => ({ id: 'p1', imagePublicId: null }),
      del: async () => undefined,
    },
  });
  await service.update('p1', { name: 'New' }, businessId);
  expect(tx.productPrice.upsert).not.toHaveBeenCalled();
  expect(tx.priceList.findFirst).not.toHaveBeenCalled();
});

test('[ERROR] update rejects the default list id in prices', async () => {
  const { service, tx } = ctx;
  Object.assign(service, {
    cacheService: {
      get: async () => ({ id: 'p1', imagePublicId: null }),
      del: async () => undefined,
    },
  });
  await expect(
    service.update(
      'p1',
      { prices: [{ priceListId: defaultListId, price: 1 }] },
      businessId,
    ),
  ).rejects.toThrow('El precio de la lista predeterminada se define con el precio de venta.');
  expect(tx.productPrice.upsert).not.toHaveBeenCalled();
});

test('[OK] scopes product rows, totals and brand suggestions to the business', async () => {
  const { service, count, findMany, findBrands } = ctx;
  await service.findAll({ page: 1, limit: 10, search: 'Item' }, businessId);
  await service.findBrands(businessId, 'Ac');
  const where = expect.objectContaining({ businessId, isActive: true });
  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith({
    where,
    skip: 0,
    take: 10,
    include: pricesInclude,
  });
  expect(findBrands).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { businessId, name: { contains: 'Ac', mode: 'insensitive' } },
    }),
  );
});

test('[ERROR] product detail and validation reject a product from another business', async () => {
  const { service, findFirst, findMany, get } = ctx;
  await expect(service.findOne('p1', businessId)).rejects.toThrow('not found');
  await expect(service.validateProducts(['p1'], businessId)).rejects.toThrow(
    'not found',
  );
  expect(get).toHaveBeenCalledWith('product:business-1:p1');
  expect(findFirst).toHaveBeenCalledWith({
    where: { id: 'p1', businessId, isActive: true },
    include: pricesInclude,
  });
  expect(findMany).toHaveBeenCalledWith({
    where: { id: { in: ['p1'] }, businessId, isActive: true },
  });
});

test('[OK] scopes product edits, cache invalidation and deactivation to the business', async () => {
  const { service, tx } = ctx;
  const product = { id: 'p1', businessId, imagePublicId: 'old' };
  const update = mock(async () => product);
  const deleteImage = mock(async () => undefined);
  const del = mock(async () => undefined);
  Object.assign(service, {
    product: { update },
    cacheService: { get: async () => product, del },
    cloudinaryService: { deleteImage },
  });
  tx.product.update.mockImplementation(update as never);

  await service.update(
    product.id,
    { brand: ' Widget ', imagePublicId: 'new' },
    businessId,
  );
  await service.remove(product.id, businessId);

  const where = { id: product.id, businessId };
  expect(update).toHaveBeenNthCalledWith(1, {
    where,
    data: { brand: 'Widget', imagePublicId: 'new' },
  });
  expect(update).toHaveBeenNthCalledWith(2, {
    where,
    data: { isActive: false, imageUrl: null, imagePublicId: null },
  });
  expect(tx.brand.createMany).toHaveBeenCalledWith({
    data: [{ businessId, name: 'Widget', normalizedName: 'widget' }],
    skipDuplicates: true,
  });
  expect(deleteImage).toHaveBeenCalledWith('old');
  expect(del).toHaveBeenCalledWith('product:business-1:p1');
});
