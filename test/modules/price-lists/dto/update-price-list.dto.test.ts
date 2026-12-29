import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdatePriceListDto } from 'src/modules/price-lists/dto/update-price-list.dto';

const check = (payload: unknown) =>
  validate(plainToInstance(UpdatePriceListDto, payload));

test('[OK] accepts an empty payload', async () => {
  expect(await check({})).toEqual([]);
});

test('[OK] accepts name and isActive together', async () => {
  expect(await check({ name: 'Nueva', isActive: false })).toEqual([]);
});

test('[ERROR] rejects a non boolean isActive', async () => {
  const errors = await check({ isActive: 'no' });
  expect(errors.map((e) => e.property)).toEqual(['isActive']);
});

test('[ERROR] rejects an invalid name when provided', async () => {
  const errors = await check({ name: '' });
  expect(errors.map((e) => e.property)).toEqual(['name']);
});

test('[ERROR] an invalid isActive explains why in Spanish', async () => {
  const errors = await check({ isActive: 'no' });
  expect(Object.values(errors[0].constraints ?? {})).toContain(
    'El estado de la lista no es válido.',
  );
});
