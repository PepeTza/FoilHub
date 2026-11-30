import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  OfferStatus,
} from '../../../domain/entities/trade-offer.entity.js';
import type {
  ProposalStatus,
} from '../../../domain/entities/trade-proposal.entity.js';
import type {
  LoginResponseDto,
  MeResponseDto,
  UserSummaryDto,
} from '../presenters/auth.presenter.js';
import type { CardDto } from '../presenters/card.presenter.js';
import type { OfferDto } from '../presenters/offer.presenter.js';
import type { ProposalDto } from '../presenters/proposal.presenter.js';

/** Esquemas de respuesta para OpenAPI / Swagger alineados con docs/ARCHITECTURE.md §6. */
export class ErrorResponseSwaggerDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({ example: 'VALIDATION_ERROR' })
  error!: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Datos inválidos',
  })
  message!: string | string[];
}

export class UserSummarySwaggerDto implements UserSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana' })
  username!: string;
}

export class LoginResponseSwaggerDto implements LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer', enum: ['Bearer'] })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 3600, description: 'Segundos hasta expirar' })
  expiresIn!: number;

  @ApiProperty({ type: UserSummarySwaggerDto })
  user!: UserSummarySwaggerDto;
}

export class MeResponseSwaggerDto implements MeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ana' })
  username!: string;

  @ApiPropertyOptional({ nullable: true, example: 'Discord: ana#1234' })
  contactInfo!: string | null;
}

export class CardSwaggerDto implements CardDto {
  @ApiProperty({ example: 'BT1-025' })
  code!: string;

  @ApiProperty({ example: 'WarGreymon' })
  name!: string;

  @ApiPropertyOptional({
    nullable: true,
    example: 'Release Special Booster Ver.1.0 [BT01-03]',
  })
  setName!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'SR' })
  rarity!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Red' })
  color!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Digimon' })
  cardType!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'https://images.digimoncard.io/images/cards/BT1-025.jpg',
  })
  imageUrl!: string | null;
}

export class CardPageSwaggerDto {
  @ApiProperty({ type: [CardSwaggerDto] })
  items!: CardSwaggerDto[];

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;

  @ApiProperty({ example: 40 })
  total!: number;
}

export class OfferCardLineSwaggerDto {
  @ApiProperty({ type: CardSwaggerDto })
  card!: CardSwaggerDto;

  @ApiProperty({ example: 2, minimum: 1, maximum: 99 })
  quantity!: number;
}

export class OfferSwaggerDto implements OfferDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: UserSummarySwaggerDto })
  owner!: UserSummarySwaggerDto;

  @ApiProperty({ type: OfferCardLineSwaggerDto })
  offered!: OfferCardLineSwaggerDto;

  @ApiProperty({ type: OfferCardLineSwaggerDto })
  wanted!: OfferCardLineSwaggerDto;

  @ApiProperty({ enum: ['OPEN', 'COMPLETED', 'CANCELLED'], example: 'OPEN' })
  status!: OfferStatus;

  @ApiProperty({ format: 'date-time', example: '2026-11-30T12:00:00.000Z' })
  createdAt!: string;

  @ApiPropertyOptional({ nullable: true, format: 'date-time', example: null })
  closedAt!: string | null;
}

export class OfferPageSwaggerDto {
  @ApiProperty({ type: [OfferSwaggerDto] })
  items!: OfferSwaggerDto[];

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;

  @ApiProperty({ example: 12 })
  total!: number;
}

export class ProposalContactsSwaggerDto {
  @ApiPropertyOptional({ nullable: true, example: 'Discord: ana#1234' })
  offerOwner!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'beto@mail.com' })
  proposer!: string | null;
}

export class ProposalSwaggerDto implements ProposalDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: OfferSwaggerDto })
  offer!: OfferSwaggerDto;

  @ApiProperty({ type: UserSummarySwaggerDto })
  proposer!: UserSummarySwaggerDto;

  @ApiPropertyOptional({ nullable: true, type: () => OfferSwaggerDto })
  counterOffer!: OfferSwaggerDto | null;

  @ApiPropertyOptional({ nullable: true, example: '¿Hacemos el cambio?' })
  message!: string | null;

  @ApiProperty({
    enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
    example: 'PENDING',
  })
  status!: ProposalStatus;

  @ApiProperty({ format: 'date-time', example: '2026-11-30T12:00:00.000Z' })
  createdAt!: string;

  @ApiPropertyOptional({ nullable: true, format: 'date-time', example: null })
  respondedAt!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: ProposalContactsSwaggerDto,
    description:
      'Solo se incluye cuando la propuesta está ACCEPTED y quien consulta es parte del intercambio.',
  })
  contacts!: ProposalContactsSwaggerDto | null;
}
