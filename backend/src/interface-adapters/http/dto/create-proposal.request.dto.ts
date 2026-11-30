import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProposalRequestDto {
  /** Oferta propia que es la inversa exacta (si no hace match → COUNTER_OFFER_NOT_MATCHING). */
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID de una oferta propia abierta que sea la inversa exacta (match)',
  })
  @IsOptional()
  @IsString()
  counterOfferId?: string;

  /** Límite de §5 (VARCHAR(280)); el contrato no tiene code de dominio para esto. */
  @ApiPropertyOptional({
    example: 'Tengo las copias listas para cambiar.',
    maxLength: 280,
    description: 'Mensaje opcional para el dueño de la oferta',
  })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  message?: string;
}
