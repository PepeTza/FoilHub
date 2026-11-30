import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// Solo tipos y límites de transporte: las reglas de username y contraseña las valida
// el dominio (INVALID_USERNAME, WEAK_PASSWORD).
export class RegisterRequestDto {
  @ApiProperty({
    example: 'ana',
    description: 'Nombre de usuario (3–20 caracteres alfanuméricos o _)',
  })
  @IsString()
  username!: string;

  @ApiProperty({
    example: 'secreta123',
    description: 'Contraseña (mínimo 8 caracteres, máximo 72)',
  })
  @IsString()
  password!: string;

  @ApiPropertyOptional({
    example: 'Discord: ana#1234',
    maxLength: 100,
    description: 'Dato de contacto visible solo al aceptar una propuesta',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactInfo?: string;
}
