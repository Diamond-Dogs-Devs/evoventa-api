import {
  IsEmail,
  IsString,
  IsMobilePhone,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class CreateClientDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsMobilePhone()
  telephone: string;

  @IsString()
  address: string;

  @IsString()
  rfc: string;

  /** Price list used for this client's orders. Falls back to the default list. */
  @IsOptional()
  @IsUUID()
  priceListId?: string | null;
}
