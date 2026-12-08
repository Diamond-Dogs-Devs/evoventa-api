import { ProductStatus } from '@prisma/client';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsNotEmpty,
  Min,
  IsEnum,
  IsUrl,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { StatusList } from '../enum/status.enum';

export class CreateProductDto {
  @IsString()
  barcode!: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsUrl()
  @Transform(({ value }) => (value === '' ? undefined : value))
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (value === '' ? undefined : value))
  imagePublicId?: string;

  @IsString()
  name!: string;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Type(() => Number)
  purchasePrice!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Type(() => Number)
  salePrice!: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  brand?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsEnum(StatusList, { message: `Possible status values are ${StatusList}` })
  @IsString()
  status?: ProductStatus = ProductStatus.AVAILABLE;
}
