import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';

import {
  AuthGuard,
  GetUser,
  Roles,
  RolesGuard,
  type CurrentUser,
} from '../../common';
import { PriceListsService } from './price-lists.service';
import { CreatePriceListDto, UpdatePriceListDto } from './dto';

@Controller('price-lists')
@UseGuards(AuthGuard)
export class PriceListsController {
  constructor(private readonly priceListsService: PriceListsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  create(@GetUser() user: CurrentUser, @Body() dto: CreatePriceListDto) {
    return this.priceListsService.create(dto, user.businessId);
  }

  @Get()
  findAll(@GetUser() user: CurrentUser) {
    return this.priceListsService.findAll(user.businessId);
  }

  @Get(':id')
  findOne(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.priceListsService.findOne(id, user.businessId);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  update(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() dto: UpdatePriceListDto,
  ) {
    return this.priceListsService.update(id, dto, user.businessId);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  remove(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.priceListsService.remove(id, user.businessId);
  }
}
