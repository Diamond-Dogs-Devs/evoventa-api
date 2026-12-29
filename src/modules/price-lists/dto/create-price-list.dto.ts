import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreatePriceListDto {
  // class-validator reports in bottom-up order, so the first message a client
  // sees is "Escribe un nombre" when the name is missing or empty.
  @MaxLength(50, { message: 'El nombre no puede pasar de 50 caracteres.' })
  @IsString({ message: 'El nombre debe ser texto.' })
  @IsNotEmpty({ message: 'Escribe un nombre para la lista.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name!: string;
}
