import { expect, mock, test } from 'bun:test';
import type { CurrentUser } from 'src/common';
import { PriceListsController } from 'src/modules/price-lists/price-lists.controller';
import type { PriceListsService } from 'src/modules/price-lists/price-lists.service';

const user = { businessId: 'business-1' } as CurrentUser;

function setup() {
  const result = { id: 'l1' };
  const service = {
    create: mock(async () => result),
    findAll: mock(async () => [result]),
    findOne: mock(async () => result),
    update: mock(async () => result),
    remove: mock(async () => result),
  };
  const controller = new PriceListsController(
    service as unknown as PriceListsService,
  );
  return { controller, service, result };
}

test('[OK] create delegates with the user business', async () => {
  const { controller, service, result } = setup();
  expect(await controller.create(user, { name: 'A' })).toBe(result);
  expect(service.create).toHaveBeenCalledWith({ name: 'A' }, 'business-1');
});

test('[OK] findAll delegates with the user business', async () => {
  const { controller, service } = setup();
  expect(await controller.findAll(user)).toEqual([{ id: 'l1' }]);
  expect(service.findAll).toHaveBeenCalledWith('business-1');
});

test('[OK] findOne delegates with id and business', async () => {
  const { controller, service, result } = setup();
  expect(await controller.findOne(user, 'l1')).toBe(result);
  expect(service.findOne).toHaveBeenCalledWith('l1', 'business-1');
});

test('[OK] update delegates with id, dto and business', async () => {
  const { controller, service, result } = setup();
  expect(await controller.update(user, 'l1', { isActive: false })).toBe(result);
  expect(service.update).toHaveBeenCalledWith(
    'l1',
    { isActive: false },
    'business-1',
  );
});

test('[OK] remove delegates with id and business', async () => {
  const { controller, service, result } = setup();
  expect(await controller.remove(user, 'l1')).toBe(result);
  expect(service.remove).toHaveBeenCalledWith('l1', 'business-1');
});
