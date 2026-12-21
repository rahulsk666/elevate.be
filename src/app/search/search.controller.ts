import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorators/user.decorator';
import { SearchQueryDto } from './dto/search-query.dto';
import { SearchService } from './search.service';

@ApiTags('search')
@ApiBearerAuth()
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post()
  @ApiOperation({ summary: 'Hybrid full-text and vector lesson search' })
  search(@User('id') userId: string, @Body() dto: SearchQueryDto) {
    return this.searchService.search(userId, dto);
  }

  @Post('reindex')
  @ApiOperation({ summary: 'Reindex the current user lesson chunks' })
  reindex(@User('id') userId: string) {
    return this.searchService.reindex(userId);
  }
}
