import { IsObject, IsUUID } from 'class-validator';

export class ConfirmPlanDto {
  @IsUUID()
  generationId: string;

  @IsObject()
  draft: Record<string, unknown>;
}
