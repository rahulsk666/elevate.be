import { Body, Controller, Post } from '@nestjs/common';
import { User } from 'src/common/decorators/user.decorator';
import { SearchQueryDto } from './dto/search-query.dto';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post()
  search(@User('id') userId: string, @Body() dto: SearchQueryDto) {
    return this.searchService.search(userId, dto);
  }

  @Post('reindex')
  reindex(@User('id') userId: string) {
    return this.searchService.reindex(userId);
  }
}
