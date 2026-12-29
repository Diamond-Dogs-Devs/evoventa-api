import { expect, mock, test } from 'bun:test';
import type { CurrentUser } from 'src/common';
import { ClientsService } from 'src/modules/clients/clients.service';

const user: CurrentUser = {
  id: 'seller-1',
  businessId: 'business-1',
  name: 'Ada',
  email: 'ada@example.com',
  role: 'USER',
};
const scope = { businessId: user.businessId, userId: user.id };
const dto = {
  name: 'Sam',
  email: 'sam@example.com',
  telephone: '5512345678',
  address: 'Mexico City',
  rfc: 'XAXX010101000',
};

function setup() {
  const create = mock(async (args: { data: object }) => ({
    id: 'client-1',
    ...args.data,
  }));
  const count = mock(async () => 1);
  const findMany = mock(async () => []);
  const findFirst = mock(async () => null);
  const get = mock(async () => null);
  const service = Object.assign(Object.create(ClientsService.prototype), {
    client: {
      create,
      count,
      findMany,
      findFirst,
      findUnique: async () => null,
    },
    cacheService: { get },
  }) as ClientsService;
  return { service, create, count, findMany, findFirst, get };
}

test('[OK] creates clients with the authenticated business and owner', async () => {
  const { service, create } = setup();
  await service.create(dto, user);
  expect(create).toHaveBeenCalledWith({ data: { ...dto, ...scope } });
});

test('[OK] scopes client search, rows and pagination totals to the seller', async () => {
  const { service, count, findMany } = setup();
  await service.findAll({ page: 1, limit: 10, search: 'Sam' }, user);
  const where = expect.objectContaining({
    ...scope,
    isActive: true,
    OR: expect.any(Array),
  });
  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith({ where, skip: 0, take: 10 });
});

test('[ERROR] client detail cannot reuse another seller or business cache entry', async () => {
  const { service, findFirst, get } = setup();
  await expect(service.findOne('client-1', user)).rejects.toThrow('not found');
  expect(get).toHaveBeenCalledWith('client:business-1:seller-1:client-1');
  expect(findFirst).toHaveBeenCalledWith({
    where: { id: 'client-1', ...scope, isActive: true },
  });
});

test('[OK] updates and deactivates only clients owned by the seller', async () => {
  const { service } = setup();
  const client = { id: 'client-1', ...scope };
  const update = mock(async () => client);
  const del = mock(async () => undefined);
  Object.assign(service, {
    client: { update, findFirst: async () => client },
    cacheService: { get: async () => null, set: async () => undefined, del },
  });

  await service.update(client.id, { name: 'Samuel' }, user);
  await service.remove(client.id, user);

  const where = { id: client.id, ...scope };
  expect(update).toHaveBeenNthCalledWith(1, {
    where,
    data: { name: 'Samuel' },
  });
  expect(update).toHaveBeenNthCalledWith(2, {
    where,
    data: { isActive: false },
  });
  expect(del).toHaveBeenCalledWith('client:business-1:seller-1:client-1');
});

function withPriceList(service: ClientsService, found: { id: string } | null) {
  const findList = mock(async () => found);
  Object.assign(service, { priceList: { findFirst: findList } });
  return findList;
}

test('[OK] creates a client with a price list of the same business that is active', async () => {
  const { service, create } = setup();
  const findList = withPriceList(service, { id: 'list-1' });
  await service.create({ ...dto, priceListId: 'list-1' }, user);
  expect(findList).toHaveBeenCalledWith({
    where: { id: 'list-1', businessId: user.businessId, isActive: true },
    select: { id: true },
  });
  expect(create).toHaveBeenCalledWith({
    data: { ...dto, priceListId: 'list-1', ...scope },
  });
});

test('[ERROR] rejects creating a client with an unknown, inactive or foreign price list', async () => {
  const { service, create } = setup();
  withPriceList(service, null);
  await expect(
    service.create({ ...dto, priceListId: 'list-x' }, user),
  ).rejects.toThrow('La lista de precio no existe o está desactivada.');
  expect(create).not.toHaveBeenCalled();
});

test('[OK] skips price list validation when priceListId is absent or null', async () => {
  const { service } = setup();
  const findList = withPriceList(service, null);
  await service.create(dto, user);
  await service.create({ ...dto, priceListId: null }, user);
  expect(findList).not.toHaveBeenCalled();
});

test('[ERROR] rejects updating a client with an invalid price list', async () => {
  const { service } = setup();
  const client = { id: 'client-1', ...scope };
  const update = mock(async () => client);
  Object.assign(service, {
    client: { update, findFirst: async () => client },
    cacheService: { get: async () => null, set: async () => undefined },
  });
  withPriceList(service, null);
  await expect(
    service.update(client.id, { priceListId: 'list-x' }, user),
  ).rejects.toThrow('La lista de precio no existe o está desactivada.');
  expect(update).not.toHaveBeenCalled();
});
