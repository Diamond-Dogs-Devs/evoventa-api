import {
  Controller,
  Get,
  Body,
  Param,
  Query,
  Patch,
  Delete,
  UseGuards,
} from '@nestjs/common';

import { UsersService } from './users.service';

import { AuthGuard, CurrentUser, GetUser, PaginationDto } from '../../common';

import { UpdateUserDto } from './dto';

import { Role } from '@prisma/client';

import { RolesGuard, Roles } from '../../common';

@Controller('users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('email/:email')
  findByEmail(@GetUser() user: CurrentUser, @Param('email') email: string) {
    return this.usersService.findByEmail(email, user.businessId);
  }

  @Get()
  findAll(@GetUser() user: CurrentUser, @Query() paginationDto: PaginationDto) {
    return this.usersService.findAll(paginationDto, user.businessId);
  }

  @Get(':id')
  findOne(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.usersService.findOne(id, user.businessId);
  }

  @Patch(':id')
  update(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(id, updateUserDto, user.businessId);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  remove(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.usersService.remove(id, user.businessId);
  }
}
