import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsUUID } from 'class-validator';

export class ConfirmPlanDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  generationId: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  draft: Record<string, unknown>;
}
