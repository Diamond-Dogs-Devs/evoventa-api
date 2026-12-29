import { Type } from 'class-transformer';
import { IsNumber, IsUUID, Min } from 'class-validator';

export class ProductPriceDto {
  @IsUUID()
  priceListId!: string;

  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Type(() => Number)
  price!: number;
}
