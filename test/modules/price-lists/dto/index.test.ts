import { expect, test } from 'bun:test';
import * as dto from 'src/modules/price-lists/dto';
import { CreatePriceListDto } from 'src/modules/price-lists/dto/create-price-list.dto';
import { UpdatePriceListDto } from 'src/modules/price-lists/dto/update-price-list.dto';

test('[OK] barrel exports both price list DTOs', () => {
  expect(dto.CreatePriceListDto).toBe(CreatePriceListDto);
  expect(dto.UpdatePriceListDto).toBe(UpdatePriceListDto);
});
