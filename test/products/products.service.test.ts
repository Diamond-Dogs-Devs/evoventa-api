import { expect, mock, test } from 'bun:test';
import { ProductsService } from 'src/modules/products/products.service';

const businessId = 'business-1';
const dto = {
  barcode: '123',
  name: 'Item',
  purchasePrice: 10,
  salePrice: 20,
  brand: 'Acme',
};

function setup() {
  const create = mock(async () => ({ brand: 'Acme' }));
  const createMany = mock(async () => ({ count: 1 }));
  const count = mock(async () => 0);
  const findMany = mock(async () => []);
  const findBrands = mock(async () => []);
  const findFirst = mock(async () => null);
  const get = mock(async () => null);
  const transaction = { product: { create }, brand: { createMany } };
  const service = Object.assign(Object.create(ProductsService.prototype), {
    product: { count, findMany, findFirst, findUnique: async () => null },
    brand: { findMany: findBrands },
    cacheService: { get },
    $transaction: (operation: (tx: typeof transaction) => unknown) =>
      operation(transaction),
  }) as ProductsService;
  return {
    service,
    create,
    createMany,
    count,
    findMany,
    findBrands,
    findFirst,
    get,
  };
}

test('[OK] creates the product and catalog brand in the authenticated business', async () => {
  const { service, create, createMany } = setup();
  await service.create(dto, businessId);
  expect(create).toHaveBeenCalledWith({ data: { ...dto, businessId } });
  expect(createMany).toHaveBeenCalledWith({
    data: [{ businessId, name: 'Acme', normalizedName: 'acme' }],
    skipDuplicates: true,
  });
});

test('[OK] scopes product rows, totals and brand suggestions to the business', async () => {
  const { service, count, findMany, findBrands } = setup();
  await service.findAll({ page: 1, limit: 10, search: 'Item' }, businessId);
  await service.findBrands(businessId, 'Ac');
  const where = expect.objectContaining({ businessId, isActive: true });
  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith({ where, skip: 0, take: 10 });
  expect(findBrands).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { businessId, name: { contains: 'Ac', mode: 'insensitive' } },
    }),
  );
});

test('[ERROR] product detail and validation reject a product from another business', async () => {
  const { service, findFirst, findMany, get } = setup();
  await expect(service.findOne('p1', businessId)).rejects.toThrow('not found');
  await expect(service.validateProducts(['p1'], businessId)).rejects.toThrow(
    'not found',
  );
  expect(get).toHaveBeenCalledWith('product:business-1:p1');
  expect(findFirst).toHaveBeenCalledWith({
    where: { id: 'p1', businessId, isActive: true },
  });
  expect(findMany).toHaveBeenCalledWith({
    where: { id: { in: ['p1'] }, businessId, isActive: true },
  });
});

test('[OK] scopes product edits, cache invalidation and deactivation to the business', async () => {
  const { service } = setup();
  const product = { id: 'p1', businessId, imagePublicId: 'old' };
  const update = mock(async () => product);
  const createMany = mock(async () => ({ count: 1 }));
  const deleteImage = mock(async () => undefined);
  const del = mock(async () => undefined);
  const transaction = { product: { update }, brand: { createMany } };
  Object.assign(service, {
    product: { update },
    cacheService: { get: async () => product, del },
    cloudinaryService: { deleteImage },
    $transaction: (operation: (tx: typeof transaction) => unknown) =>
      operation(transaction),
  });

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
  expect(createMany).toHaveBeenCalledWith({
    data: [{ businessId, name: 'Widget', normalizedName: 'widget' }],
    skipDuplicates: true,
  });
  expect(deleteImage).toHaveBeenCalledWith('old');
  expect(del).toHaveBeenCalledWith('product:business-1:p1');
});
