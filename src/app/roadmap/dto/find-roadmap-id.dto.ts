import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class FindRoadmapIdDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;
}
