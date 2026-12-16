import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateClientDto } from 'src/modules/clients/dto/create-client.dto';

const payload = {
  name: 'Sam',
  email: 'sam@example.com',
  telephone: '5512345678',
  address: 'Mexico City',
  rfc: 'XAXX010101000',
};
const check = (extra: object = {}) =>
  validate(plainToInstance(CreateClientDto, { ...payload, ...extra }));

test('[OK] accepts a client without priceListId', async () => {
  expect(await check()).toEqual([]);
});

test('[OK] accepts a UUID priceListId', async () => {
  expect(
    await check({ priceListId: '22222222-2222-4222-8222-222222222222' }),
  ).toEqual([]);
});

test('[OK] accepts a null priceListId', async () => {
  expect(await check({ priceListId: null })).toEqual([]);
});

test('[ERROR] rejects a priceListId that is not a UUID', async () => {
  const errors = await check({ priceListId: 'abc' });
  expect(errors.map((e) => e.property)).toEqual(['priceListId']);
});
