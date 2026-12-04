import { HttpException, HttpStatus } from '@nestjs/common';

export function normalizeBrand(brand: string): string {
  const normalizedBrand = brand.trim();
  if (!normalizedBrand) {
    throw new HttpException('Brand cannot be empty', HttpStatus.BAD_REQUEST);
  }

  return normalizedBrand;
}
