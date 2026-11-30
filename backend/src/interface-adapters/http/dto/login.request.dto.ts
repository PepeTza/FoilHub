import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

// Sin límites de username: uno mal formado debe dar el mismo INVALID_CREDENTIALS.
export class LoginRequestDto {
  @ApiProperty({ example: 'ana' })
  @IsString()
  username!: string;

  /** Tope de transporte para no hashear cuerpos enormes. */
  @ApiProperty({ example: 'secreta123', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  password!: string;
}
