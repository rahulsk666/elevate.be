import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common';
import { UserService } from './user.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { IdParamDto } from './dto/id-param.dto';
import { User as UserDecorator } from 'src/common/decorators/user.decorator';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('profile')
  async getProfile(@UserDecorator('id') userId: string) {
    return this.userService.findById(userId);
  }

  @Get(':id')
  async getUser(
    @Param() params: IdParamDto,
    @UserDecorator('id') userId: string,
  ) {
    if (params.id !== userId) {
      throw new NotFoundException('User not found');
    }
    const user = await this.userService.findById(params.id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  @Patch()
  async updateUser(
    @UserDecorator('id') userId: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.userService.updateUser(userId, updateUserDto);
  }
}
