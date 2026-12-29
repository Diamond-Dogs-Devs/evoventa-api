import { beforeEach, expect, mock, test } from 'bun:test';
import { PriceListsService } from 'src/modules/price-lists/price-lists.service';

const businessId = 'business-1';
const defaultList = { id: 'default', name: 'Lista 1', isDefault: true };

function setup() {
  const db = {
    priceList: {
      findFirst: mock(async (): Promise<unknown> => defaultList),
      findUnique: mock(async (): Promise<unknown> => null),
      findMany: mock(async () => [defaultList]),
      create: mock(async (args: { data: object }) => ({
        id: 'new',
        ...args.data,
      })),
      update: mock(async (args: { data: object }) => ({
        id: 'l1',
        ...args.data,
      })),
    },
    client: { updateMany: mock(async () => ({ count: 2 })) },
  };
  const service = Object.assign(Object.create(PriceListsService.prototype), {
    ...db,
    $transaction: (run: (tx: typeof db) => unknown) => run(db),
  }) as PriceListsService;
  return { service, ...db };
}

let ctx: ReturnType<typeof setup>;
beforeEach(() => {
  ctx = setup();
});

test('[OK] creates a list for the business after ensuring the default exists', async () => {
  const { service, priceList } = ctx;
  await expect(
    service.create({ name: 'Mayoreo' }, businessId),
  ).resolves.toEqual({
    id: 'new',
    businessId,
    name: 'Mayoreo',
  });
  expect(priceList.findUnique).toHaveBeenCalledWith({
    where: { businessId_name: { businessId, name: 'Mayoreo' } },
  });
  expect(priceList.create).toHaveBeenCalledWith({
    data: { businessId, name: 'Mayoreo' },
  });
});

test('[OK] create makes the default list first when the business has none', async () => {
  const { service, priceList } = ctx;
  priceList.findFirst.mockResolvedValue(null);
  await service.create({ name: 'Mayoreo' }, businessId);
  expect(priceList.create).toHaveBeenNthCalledWith(1, {
    data: { businessId, name: 'Lista 1', isDefault: true },
  });
  expect(priceList.create).toHaveBeenNthCalledWith(2, {
    data: { businessId, name: 'Mayoreo' },
  });
});

test('[ERROR] create rejects a duplicated name in the business', async () => {
  const { service, priceList } = ctx;
  priceList.findUnique.mockResolvedValue({ id: 'x' });
  await expect(service.create({ name: 'Mayoreo' }, businessId)).rejects.toThrow(
    'Ya existe una lista llamada "Mayoreo", aunque esté desactivada. Usa otro nombre.',
  );
  expect(priceList.create).not.toHaveBeenCalled();
});

test('[OK] lists only active lists of the business, default first', async () => {
  const { service, priceList } = ctx;
  await expect(service.findAll(businessId)).resolves.toEqual([defaultList]);
  expect(priceList.findMany).toHaveBeenCalledWith({
    where: { businessId, isActive: true },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
});

test('[OK] finds a list scoped to the business', async () => {
  const { service, priceList } = ctx;
  await expect(service.findOne('default', businessId)).resolves.toEqual(
    defaultList,
  );
  expect(priceList.findFirst).toHaveBeenCalledWith({
    where: { id: 'default', businessId },
  });
});

test('[ERROR] findOne throws not found for a list of another business', async () => {
  const { service, priceList } = ctx;
  priceList.findFirst.mockResolvedValue(null);
  await expect(service.findOne('l9', businessId)).rejects.toThrow(
    'La lista de precio ya no existe.',
  );
});

test('[OK] renames a list when the new name is free', async () => {
  const { service, priceList } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'Old',
    isDefault: false,
  });
  await service.update('l1', { name: 'New' }, businessId);
  expect(priceList.update).toHaveBeenCalledWith({
    where: { id: 'l1' },
    data: { name: 'New' },
  });
});

test('[OK] update skips the name check when the name is unchanged', async () => {
  const { service, priceList } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'Same',
    isDefault: false,
  });
  priceList.findUnique.mockResolvedValue({ id: 'l1' });
  await service.update('l1', { name: 'Same' }, businessId);
  expect(priceList.findUnique).not.toHaveBeenCalled();
});

test('[ERROR] update rejects renaming to an existing name', async () => {
  const { service, priceList } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'Old',
    isDefault: false,
  });
  priceList.findUnique.mockResolvedValue({ id: 'l2' });
  await expect(
    service.update('l1', { name: 'Taken' }, businessId),
  ).rejects.toThrow('Ya existe una lista llamada "Taken", aunque esté desactivada. Usa otro nombre.');
  expect(priceList.update).not.toHaveBeenCalled();
});

test('[ERROR] the default list cannot be deactivated', async () => {
  const { service, priceList, client } = ctx;
  await expect(
    service.update('default', { isActive: false }, businessId),
  ).rejects.toThrow('La lista predeterminada no se puede desactivar.');
  expect(priceList.update).not.toHaveBeenCalled();
  expect(client.updateMany).not.toHaveBeenCalled();
});

test('[OK] deactivating a list detaches its clients in the same transaction', async () => {
  const { service, priceList, client } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'A',
    isDefault: false,
  });
  await service.update('l1', { isActive: false }, businessId);
  expect(client.updateMany).toHaveBeenCalledWith({
    where: { businessId, priceListId: 'l1' },
    data: { priceListId: null },
  });
  expect(priceList.update).toHaveBeenCalledWith({
    where: { id: 'l1' },
    data: { isActive: false },
  });
});

test('[OK] reactivating or renaming does not detach clients', async () => {
  const { service, priceList, client } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'A',
    isDefault: false,
  });
  await service.update('l1', { isActive: true }, businessId);
  expect(client.updateMany).not.toHaveBeenCalled();
});

test('[OK] remove soft-deletes by deactivating the list', async () => {
  const { service, priceList, client } = ctx;
  priceList.findFirst.mockResolvedValue({
    id: 'l1',
    name: 'A',
    isDefault: false,
  });
  await service.remove('l1', businessId);
  expect(client.updateMany).toHaveBeenCalledTimes(1);
  expect(priceList.update).toHaveBeenCalledWith({
    where: { id: 'l1' },
    data: { isActive: false },
  });
});

test('[ERROR] remove rejects the default list', async () => {
  const { service } = ctx;
  await expect(service.remove('default', businessId)).rejects.toThrow(
    'La lista predeterminada no se puede desactivar.',
  );
});
