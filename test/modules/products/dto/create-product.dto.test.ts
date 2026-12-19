import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from 'src/modules/products/dto/create-product.dto';
import { ProductPriceDto } from 'src/modules/products/dto/product-price.dto';

const payload = {
  name: 'Producto A',
  salePrice: 130,
  purchasePrice: 100,
  barcode: '1212121212',
  brand: 'Por alli',
  category: 'No c',
  status: 'AVAILABLE',
  imageUrl: '',
  imagePublicId: '',
};

test('[OK] accepts the supplied product without an image', async () => {
  const product = plainToInstance(CreateProductDto, payload);

  expect(await validate(product)).toEqual([]);
  expect(product.imageUrl).toBeUndefined();
  expect(product.imagePublicId).toBeUndefined();
});

test('[ERROR] rejects a nonempty invalid image URL', async () => {
  const product = plainToInstance(CreateProductDto, {
    ...payload,
    imageUrl: 'invalid-url',
  });

  expect((await validate(product)).map((error) => error.property)).toContain(
    'imageUrl',
  );
});

const listId = '22222222-2222-4222-8222-222222222222';

test('[OK] accepts and transforms nested prices into ProductPriceDto', async () => {
  const product = plainToInstance(CreateProductDto, {
    ...payload,
    prices: [{ priceListId: listId, price: '15' }],
  });

  expect(await validate(product)).toEqual([]);
  expect(product.prices?.[0]).toBeInstanceOf(ProductPriceDto);
  expect(product.prices?.[0].price).toBe(15);
});

test('[OK] prices are optional', async () => {
  expect(await validate(plainToInstance(CreateProductDto, payload))).toEqual(
    [],
  );
});

test('[ERROR] rejects prices that is not an array', async () => {
  const product = plainToInstance(CreateProductDto, {
    ...payload,
    prices: 'x',
  });

  expect((await validate(product)).map((e) => e.property)).toContain('prices');
});

test('[ERROR] rejects an invalid nested price entry', async () => {
  const product = plainToInstance(CreateProductDto, {
    ...payload,
    prices: [{ priceListId: 'nope', price: -1 }],
  });

  expect((await validate(product)).map((e) => e.property)).toContain('prices');
});
