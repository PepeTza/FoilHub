import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class ListOffersQueryDto {
  @ApiPropertyOptional({
    example: 'BT1-025',
    description: 'Filtrar por código de carta ofrecida',
  })
  @IsOptional()
  @IsString()
  offeredCardCode?: string;

  @ApiPropertyOptional({
    example: 'BT1-084',
    description: 'Filtrar por código de carta deseada',
  })
  @IsOptional()
  @IsString()
  wantedCardCode?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  /** Más de 50 se limita a 50 en el caso de uso. */
  @ApiPropertyOptional({
    example: 20,
    minimum: 1,
    maximum: 50,
    default: 20,
    description: 'Tamaño de página (máximo 50)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
