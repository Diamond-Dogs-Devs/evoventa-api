import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from 'src/modules/products/dto/create-product.dto';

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
