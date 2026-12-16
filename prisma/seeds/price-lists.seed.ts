import { PrismaClient, Product } from '@prisma/client';

/**
 * Default list ("Lista 1") priced at salePrice, plus a "Mayoreo" list at 90%
 * of it. The wholesale list is assigned to the given client.
 */
export async function seedPriceLists(
  prisma: PrismaClient,
  businessId: string,
  products: Product[],
  wholesaleClientId: string,
) {
  const defaultList =
    (await prisma.priceList.findFirst({
      where: { businessId, isDefault: true },
    })) ??
    (await prisma.priceList.create({
      data: { businessId, name: 'Lista 1', isDefault: true },
    }));

  const wholesale = await prisma.priceList.upsert({
    where: { businessId_name: { businessId, name: 'Mayoreo' } },
    update: {},
    create: { businessId, name: 'Mayoreo' },
  });

  for (const product of products) {
    for (const [list, price] of [
      [defaultList, product.salePrice],
      [wholesale, Math.round(product.salePrice * 0.9 * 100) / 100],
    ] as const) {
      await prisma.productPrice.upsert({
        where: {
          productId_priceListId: {
            productId: product.id,
            priceListId: list.id,
          },
        },
        update: {},
        create: { productId: product.id, priceListId: list.id, price },
      });
    }
  }

  await prisma.client.update({
    where: { id: wholesaleClientId },
    data: { priceListId: wholesale.id },
  });
}
