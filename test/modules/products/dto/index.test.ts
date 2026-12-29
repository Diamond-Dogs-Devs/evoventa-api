import { expect, test } from 'bun:test';
import * as dto from 'src/modules/products/dto';
import { CreateProductDto } from 'src/modules/products/dto/create-product.dto';
import { ProductPriceDto } from 'src/modules/products/dto/product-price.dto';
import { UpdateProductDto } from 'src/modules/products/dto/update-product.dto';

test('[OK] barrel exports the product DTOs including ProductPriceDto', () => {
  expect(dto.CreateProductDto).toBe(CreateProductDto);
  expect(dto.UpdateProductDto).toBe(UpdateProductDto);
  expect(dto.ProductPriceDto).toBe(ProductPriceDto);
});
