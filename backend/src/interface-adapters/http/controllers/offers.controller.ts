import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Page } from '../../../application/ports/page.js';
import { CancelTradeOfferUseCase } from '../../../application/use-cases/offers/cancel-trade-offer.use-case.js';
import { CreateTradeOfferUseCase } from '../../../application/use-cases/offers/create-trade-offer.use-case.js';
import { FindMatchesForOfferUseCase } from '../../../application/use-cases/offers/find-matches-for-offer.use-case.js';
import { GetOfferUseCase } from '../../../application/use-cases/offers/get-offer.use-case.js';
import { ListMyOffersUseCase } from '../../../application/use-cases/offers/list-my-offers.use-case.js';
import { ListOpenOffersUseCase } from '../../../application/use-cases/offers/list-open-offers.use-case.js';
import type { AuthenticatedUser } from '../authenticated-request.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import {
  ErrorResponseSwaggerDto,
  OfferPageSwaggerDto,
  OfferSwaggerDto,
} from '../dto/api-responses.dto.js';
import { CreateOfferRequestDto } from '../dto/create-offer.request.dto.js';
import { ListOffersQueryDto } from '../dto/list-offers.query.dto.js';
import { MyOffersQueryDto } from '../dto/my-offers.query.dto.js';
import {
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from '../guards/jwt-auth.guard.js';
import {
  type OfferDto,
  OfferPresenter,
} from '../presenters/offer.presenter.js';

@ApiTags('offers')
@Controller('offers')
export class OffersController {
  constructor(
    private readonly createOffer: CreateTradeOfferUseCase,
    private readonly listOpenOffers: ListOpenOffersUseCase,
    private readonly listMyOffers: ListMyOffersUseCase,
    private readonly getOffer: GetOfferUseCase,
    private readonly cancelOffer: CancelTradeOfferUseCase,
    private readonly findMatches: FindMatchesForOfferUseCase,
  ) {}

  /** Público. Con sesión, no incluye las ofertas propias. */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary:
      'Listar ofertas abiertas (excluye las propias si hay sesión iniciada)',
  })
  @ApiResponse({ status: 200, type: OfferPageSwaggerDto })
  async list(
    @Query() query: ListOffersQueryDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ): Promise<Page<OfferDto>> {
    const page = await this.listOpenOffers.execute({
      viewerId: user?.id,
      offeredCardCode: query.offeredCardCode,
      wantedCardCode: query.wantedCardCode,
      page: query.page,
      pageSize: query.pageSize,
    });
    return OfferPresenter.toPageDto(page);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Publicar una nueva oferta de intercambio' })
  @ApiResponse({ status: 201, type: OfferSwaggerDto })
  @ApiResponse({ status: 400, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 401, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 404, type: ErrorResponseSwaggerDto })
  async create(
    @Body() body: CreateOfferRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OfferDto> {
    return OfferPresenter.toDto(
      await this.createOffer.execute({
        ownerId: user.id,
        offeredCardCode: body.offeredCardCode,
        offeredQuantity: body.offeredQuantity,
        wantedCardCode: body.wantedCardCode,
        wantedQuantity: body.wantedQuantity,
      }),
    );
  }

  // Antes de ':id' para que "mine" no se tome como un id.
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Listar mis ofertas con filtro opcional de estado' })
  @ApiResponse({ status: 200, type: [OfferSwaggerDto] })
  @ApiResponse({ status: 401, type: ErrorResponseSwaggerDto })
  async mine(
    @Query() query: MyOffersQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OfferDto[]> {
    return OfferPresenter.toDtos(
      await this.listMyOffers.execute({
        ownerId: user.id,
        status: query.status,
      }),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener detalle de una oferta' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: OfferSwaggerDto })
  @ApiResponse({ status: 404, type: ErrorResponseSwaggerDto })
  async detail(@Param('id') id: string): Promise<OfferDto> {
    return OfferPresenter.toDto(await this.getOffer.execute({ offerId: id }));
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'Cancelar una oferta abierta propia y auto-rechazar sus propuestas',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: OfferSwaggerDto })
  @ApiResponse({ status: 401, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 403, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 404, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 409, type: ErrorResponseSwaggerDto })
  async cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OfferDto> {
    return OfferPresenter.toDto(
      await this.cancelOffer.execute({ offerId: id, userId: user.id }),
    );
  }

  /** Solo el dueño de la oferta. */
  @Get(':id/matches')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'Buscar ofertas abiertas compatibles con una oferta mía',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: [OfferSwaggerDto] })
  @ApiResponse({ status: 401, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 403, type: ErrorResponseSwaggerDto })
  @ApiResponse({ status: 404, type: ErrorResponseSwaggerDto })
  async matches(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OfferDto[]> {
    return OfferPresenter.toDtos(
      await this.findMatches.execute({ offerId: id, userId: user.id }),
    );
  }
}
