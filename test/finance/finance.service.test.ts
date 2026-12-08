import { expect, mock, test } from 'bun:test';
import type { CurrentUser } from 'src/common';
import { FinancialService } from 'src/modules/finance/finance.service';

test('[OK] paid orders and projections share the authenticated order scope', async () => {
  const findMany = mock(async () => []);
  const service = Object.assign(Object.create(FinancialService.prototype), {
    order: { findMany },
    maths: { projectSales: () => [], projectRevenue: () => [] },
  }) as FinancialService;
  const user: CurrentUser = {
    id: 'seller-1',
    businessId: 'business-1',
    name: 'Ada',
    email: 'ada@example.com',
    role: 'USER',
  };
  const start = '2026-01-01';
  const end = '2026-02-01';

  await expect(service.getPaidOrders(user, start, end)).resolves.toMatchObject({
    data: [],
    meta: { totalOrders: 0 },
  });
  await service.projectSales(user, start, end);
  await service.projectRevenue(user, start, end);

  expect(findMany).toHaveBeenCalledTimes(3);
  for (const call of findMany.mock.calls) {
    expect(call).toEqual([
      expect.objectContaining({
        where: expect.objectContaining({
          businessId: user.businessId,
          userId: user.id,
          status: 'PAID',
        }),
      }),
    ]);
  }
});
