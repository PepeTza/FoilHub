import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { ProposalBox } from '../../../application/ports/trade-proposal-repository.port.js';
import {
  PROPOSAL_STATUSES,
  type ProposalStatus,
} from '../../../domain/entities/trade-proposal.entity.js';

const BOXES: readonly ProposalBox[] = ['received', 'sent'];

export class ListProposalsQueryDto {
  /** Por defecto `received`. */
  @ApiPropertyOptional({
    enum: BOXES,
    default: 'received',
    description: 'Bandeja: recibidas o enviadas',
  })
  @IsOptional()
  @IsIn(BOXES)
  box?: ProposalBox;

  @ApiPropertyOptional({
    enum: PROPOSAL_STATUSES,
    description: 'Filtrar por estado de la propuesta',
  })
  @IsOptional()
  @IsIn(PROPOSAL_STATUSES)
  status?: ProposalStatus;
}
