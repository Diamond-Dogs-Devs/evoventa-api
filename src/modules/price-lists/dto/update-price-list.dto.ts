import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreatePriceListDto } from './create-price-list.dto';

export class UpdatePriceListDto extends PartialType(CreatePriceListDto) {
  @IsOptional()
  @IsBoolean({ message: 'El estado de la lista no es válido.' })
  isActive?: boolean;
}
