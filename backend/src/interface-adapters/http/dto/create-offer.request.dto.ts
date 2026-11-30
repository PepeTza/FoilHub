import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString } from 'class-validator';

// Solo tipos: el formato del código (INVALID_CARD_CODE) y el rango 1–99 de las cantidades
// (INVALID_QUANTITY) los valida el dominio, para que el contrato devuelva esos códigos.
export class CreateOfferRequestDto {
  @ApiProperty({
    example: 'BT1-025',
    description: 'Código de la carta ofrecida',
  })
  @IsString()
  offeredCardCode!: string;

  @ApiProperty({
    example: 2,
    minimum: 1,
    maximum: 99,
    description: 'Cantidad de copias ofrecidas (1–99)',
  })
  @IsNumber()
  offeredQuantity!: number;

  @ApiProperty({
    example: 'BT1-084',
    description: 'Código de la carta deseada',
  })
  @IsString()
  wantedCardCode!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
    maximum: 99,
    description: 'Cantidad de copias deseadas (1–99)',
  })
  @IsNumber()
  wantedQuantity!: number;
}
