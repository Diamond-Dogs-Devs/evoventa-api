import { Prisma } from '@prisma/client';

export const DEFAULT_PRICE_LIST_NAME = 'Lista 1';

/** Creates the business default price list if it does not exist yet. */
export async function ensureDefaultPriceList(
  client: Prisma.TransactionClient,
  businessId: string,
) {
  const existing = await client.priceList.findFirst({
    where: { businessId, isDefault: true },
  });

  if (existing) {
    return existing;
  }

  return client.priceList.create({
    data: { businessId, name: DEFAULT_PRICE_LIST_NAME, isDefault: true },
  });
}
