import { expect, mock, test } from 'bun:test';
import type { CurrentUser } from 'src/common';
import { InventoryController } from 'src/modules/inventory/inventory.controller';
import type { InventoryService } from 'src/modules/inventory/inventory.service';

test('[OK] every inventory route forwards the authenticated business', async () => {
  const user: CurrentUser = {
    id: 'user-1',
    businessId: 'business-1',
    name: 'User',
    email: 'user@example.com',
    role: 'ADMIN',
  };
  const service = {
    createInventory: mock(),
    findAllInventories: mock(async () => ({ data: [{ id: 'inventory-1' }] })),
    findOne: mock(),
    updateInventory: mock(),
    deleteInventory: mock(),
  };
  const controller = new InventoryController(
    service as unknown as InventoryService,
  );
  const id = 'inventory-1';
  const pagination = { page: 1, limit: 10 };
  const create = { code: 'MAIN', name: 'Main', description: '', items: [] };
  const update = { name: 'Updated' };
  const response = { status: mock() };

  controller.createInventory(user, create);
  await controller.findAllInventories(user, pagination, response as never);
  controller.findOne(user, id);
  controller.updateInventory(user, id, update);
  controller.deleteInventory(user, id);

  expect(service.createInventory).toHaveBeenCalledWith(create, user.businessId);
  expect(service.findAllInventories).toHaveBeenCalledWith(
    pagination,
    user.businessId,
  );
  expect(service.findOne).toHaveBeenCalledWith(id, user.businessId);
  expect(service.updateInventory).toHaveBeenCalledWith(
    id,
    update,
    user.businessId,
  );
  expect(service.deleteInventory).toHaveBeenCalledWith(id, user.businessId);
  expect(response.status).not.toHaveBeenCalled();
});

test('[OK] an empty inventory list returns HTTP 204', async () => {
  const service = {
    findAllInventories: mock(async () => ({ data: [], meta: { total: 0 } })),
  };
  const response = { status: mock() };
  const controller = new InventoryController(
    service as unknown as InventoryService,
  );
  const user = { businessId: 'business-1' } as CurrentUser;

  expect(
    await controller.findAllInventories(
      user,
      { page: 1, limit: 10 },
      response as never,
    ),
  ).toBeUndefined();
  expect(response.status).toHaveBeenCalledWith(204);
});
