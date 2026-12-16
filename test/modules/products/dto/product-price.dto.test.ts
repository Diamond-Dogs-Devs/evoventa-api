import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductPriceDto } from 'src/modules/products/dto/product-price.dto';

const uuid = '22222222-2222-4222-8222-222222222222';
const check = (payload: unknown) =>
  validate(plainToInstance(ProductPriceDto, payload));

test.each([0, 10, 12.5, 1.2345])('[OK] accepts price %p', async (price) => {
  expect(await check({ priceListId: uuid, price })).toEqual([]);
});

test('[OK] coerces a numeric string price', async () => {
  const dto = plainToInstance(ProductPriceDto, {
    priceListId: uuid,
    price: '9.5',
  });
  expect(await validate(dto)).toEqual([]);
  expect(dto.price).toBe(9.5);
});

test('[ERROR] rejects a priceListId that is not a UUID', async () => {
  const errors = await check({ priceListId: 'abc', price: 1 });
  expect(errors.map((e) => e.property)).toEqual(['priceListId']);
});

test.each([-1, 1.23456, 'abc'])('[ERROR] rejects price %p', async (price) => {
  const errors = await check({ priceListId: uuid, price });
  expect(errors.map((e) => e.property)).toEqual(['price']);
});

test('[ERROR] rejects a missing payload', async () => {
  const errors = await check({});
  expect(errors.map((e) => e.property).sort()).toEqual([
    'price',
    'priceListId',
  ]);
});
