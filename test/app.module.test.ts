import 'reflect-metadata';
import { expect, mock, test } from 'bun:test';

// Bun cannot evaluate several existing feature modules (they import
// interfaces such as `CurrentUser` as values), so the unrelated modules are
// stubbed to let the root module be evaluated.
const stubbed: Record<string, string> = {
  'users/users.module': 'UsersModule',
  'products/products.module': 'ProductsModule',
  'orders/orders.module': 'OrdersModule',
  'clients/clients.module': 'ClientsModule',
  'inventory/inventory.module': 'InventoryModule',
  'cloudinary/cloudinary.module': 'CloudinaryModule',
  'cache/cache.module': 'CacheModule',
  'finance/finance.module': 'FinancialModule',
  'register/prospect.module': 'RegisterModule',
  'businesses/businesses.module': 'BusinessesModule',
};
for (const [path, name] of Object.entries(stubbed)) {
  mock.module(`src/modules/${path}`, () => ({ [name]: class {} }));
}

test('[OK] AppModule registers the price lists module', async () => {
  const { AppModule } = await import('src/app.module');
  const { PriceListsModule } = await import(
    'src/modules/price-lists/price-lists.module'
  );
  const imports: unknown[] = Reflect.getMetadata('imports', AppModule);

  expect(imports).toContain(PriceListsModule);
});
