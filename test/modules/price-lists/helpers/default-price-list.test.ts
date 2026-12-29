import { expect, mock, test } from 'bun:test';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_PRICE_LIST_NAME,
  ensureDefaultPriceList,
} from 'src/modules/price-lists/helpers/default-price-list';

function client(existing: { id: string } | null) {
  const findFirst = mock(async () => existing);
  const create = mock(async () => ({ id: 'created' }));
  return {
    findFirst,
    create,
    tx: {
      priceList: { findFirst, create },
    } as unknown as Prisma.TransactionClient,
  };
}

test('[OK] returns the existing default list without creating another', async () => {
  const { tx, findFirst, create } = client({ id: 'list-1' });
  await expect(ensureDefaultPriceList(tx, 'business-1')).resolves.toEqual({
    id: 'list-1',
  });
  expect(findFirst).toHaveBeenCalledWith({
    where: { businessId: 'business-1', isDefault: true },
  });
  expect(create).not.toHaveBeenCalled();
});

test('[OK] creates the default list named "Lista 1" when missing', async () => {
  const { tx, create } = client(null);
  await expect(ensureDefaultPriceList(tx, 'business-1')).resolves.toEqual({
    id: 'created',
  });
  expect(DEFAULT_PRICE_LIST_NAME).toBe('Lista 1');
  expect(create).toHaveBeenCalledWith({
    data: { businessId: 'business-1', name: 'Lista 1', isDefault: true },
  });
});
