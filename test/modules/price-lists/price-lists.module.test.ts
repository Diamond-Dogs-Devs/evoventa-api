import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { AuthModule } from 'src/modules/auth/auth.module';
import { PriceListsController } from 'src/modules/price-lists/price-lists.controller';
import { PriceListsModule } from 'src/modules/price-lists/price-lists.module';
import { PriceListsService } from 'src/modules/price-lists/price-lists.service';

test('[OK] module wires the controller and service and exports the service', () => {
  expect(Reflect.getMetadata('imports', PriceListsModule)).toEqual([
    AuthModule,
  ]);
  expect(Reflect.getMetadata('controllers', PriceListsModule)).toEqual([
    PriceListsController,
  ]);
  expect(Reflect.getMetadata('providers', PriceListsModule)).toEqual([
    PriceListsService,
  ]);
  expect(Reflect.getMetadata('exports', PriceListsModule)).toEqual([
    PriceListsService,
  ]);
});
