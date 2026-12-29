import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePriceListDto } from 'src/modules/price-lists/dto/create-price-list.dto';

const check = (payload: unknown) =>
  validate(plainToInstance(CreatePriceListDto, payload));

test('[OK] accepts a name and trims surrounding spaces', async () => {
  const dto = plainToInstance(CreatePriceListDto, { name: '  Mayoreo  ' });
  expect(await validate(dto)).toEqual([]);
  expect(dto.name).toBe('Mayoreo');
});

test('[OK] accepts a name of exactly 50 characters', async () => {
  expect(await check({ name: 'a'.repeat(50) })).toEqual([]);
});

test.each([
  ['missing', {}],
  ['empty', { name: '' }],
  ['only spaces', { name: '   ' }],
  ['not a string', { name: 5 }],
  ['longer than 50', { name: 'a'.repeat(51) }],
])('[ERROR] rejects a name that is %s', async (_label, payload) => {
  const errors = await check(payload);
  expect(errors.map((e) => e.property)).toEqual(['name']);
});

test.each([
  ['missing', {}, 'Escribe un nombre para la lista.'],
  ['not a string', { name: 5 }, 'El nombre debe ser texto.'],
  [
    'longer than 50',
    { name: 'a'.repeat(51) },
    'El nombre no puede pasar de 50 caracteres.',
  ],
])(
  '[ERROR] a name that is %s explains why in Spanish',
  async (_l, payload, text) => {
    const errors = await check(payload);
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    expect(messages).toContain(text);
  },
);
