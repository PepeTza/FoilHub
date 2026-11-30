import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  OFFER_STATUSES,
  type OfferStatus,
} from '../../../domain/entities/trade-offer.entity.js';

export class MyOffersQueryDto {
  @ApiPropertyOptional({
    enum: OFFER_STATUSES,
    description: 'Filtrar por estado de la oferta',
  })
  @IsOptional()
  @IsIn(OFFER_STATUSES)
  status?: OfferStatus;
}
