import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Page } from '../../../application/ports/page.js';
import { GetCardByCodeUseCase } from '../../../application/use-cases/cards/get-card-by-code.use-case.js';
import { SearchCardsUseCase } from '../../../application/use-cases/cards/search-cards.use-case.js';
import {
  CardPageSwaggerDto,
  CardSwaggerDto,
  ErrorResponseSwaggerDto,
} from '../dto/api-responses.dto.js';
import { SearchCardsQueryDto } from '../dto/search-cards.query.dto.js';
import { CardPresenter, type CardDto } from '../presenters/card.presenter.js';

@ApiTags('cards')
@Controller('cards')
export class CardsController {
  constructor(
    private readonly searchCards: SearchCardsUseCase,
    private readonly getCardByCode: GetCardByCodeUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Buscar cartas en el catálogo paginado' })
  @ApiResponse({ status: 200, type: CardPageSwaggerDto })
  async search(@Query() query: SearchCardsQueryDto): Promise<Page<CardDto>> {
    const result = await this.searchCards.execute(query);
    return CardPresenter.toPageDto(result);
  }

  @Get(':code')
  @ApiOperation({ summary: 'Obtener detalle de una carta por código' })
  @ApiParam({ name: 'code', example: 'BT1-025' })
  @ApiResponse({ status: 200, type: CardSwaggerDto })
  @ApiResponse({ status: 400, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 404, type: ErrorResponseSwaggerDto })
  async getByCode(@Param('code') code: string): Promise<CardDto> {
    const card = await this.getCardByCode.execute({ code });
    return CardPresenter.toDto(card);
  }
}
