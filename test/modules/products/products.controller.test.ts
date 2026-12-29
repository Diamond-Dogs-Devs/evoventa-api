import { expect, mock, test } from 'bun:test';
import type { CurrentUser } from 'src/common';
import { ProductsController } from 'src/modules/products/products.controller';
import type { ProductsService } from 'src/modules/products/products.service';

const user = { businessId: 'business-1' } as CurrentUser;
const pagination = { page: 1, limit: 10 };

test('[OK] an empty product list returns HTTP 204', async () => {
  const findAll = mock(async () => ({ data: [], meta: { total: 0 } }));
  const response = { status: mock() };
  const controller = new ProductsController({
    findAll,
  } as unknown as ProductsService);

  expect(
    await controller.findAllProducts(user, pagination, response as never),
  ).toBeUndefined();
  expect(findAll).toHaveBeenCalledWith(pagination, user.businessId);
  expect(response.status).toHaveBeenCalledWith(204);
});

test('[OK] a populated product list preserves its response', async () => {
  const result = { data: [{ id: 'product-1' }], meta: { total: 1 } };
  const findAll = mock(async () => result);
  const response = { status: mock() };
  const controller = new ProductsController({
    findAll,
  } as unknown as ProductsService);

  expect(
    await controller.findAllProducts(user, pagination, response as never),
  ).toBe(result);
  expect(response.status).not.toHaveBeenCalled();
});
