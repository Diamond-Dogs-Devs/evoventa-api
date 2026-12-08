import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { InventoryService } from './inventory.service';

import {
  AuthGuard,
  GetUser,
  PaginationDto,
  type CurrentUser,
} from '../../common';
import { CreateInventoryDto, UpdateInventoryDto } from './dto';

@Controller('inventory')
@UseGuards(AuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  createInventory(
    @GetUser() user: CurrentUser,
    @Body() createInventoryDto: CreateInventoryDto,
  ) {
    return this.inventoryService.createInventory(
      createInventoryDto,
      user.businessId,
    );
  }

  @Get()
  async findAllInventories(
    @GetUser() user: CurrentUser,
    @Query() paginationDto: PaginationDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.inventoryService.findAllInventories(
      paginationDto,
      user.businessId,
    );
    if (result.data.length === 0) {
      response.status(HttpStatus.NO_CONTENT);
      return;
    }
    return result;
  }

  @Get(':id')
  findOne(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.inventoryService.findOne(id, user.businessId);
  }

  @Patch(':id')
  updateInventory(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() updateInventoryDto: UpdateInventoryDto,
  ) {
    return this.inventoryService.updateInventory(
      id,
      updateInventoryDto,
      user.businessId,
    );
  }

  @Delete(':id')
  deleteInventory(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.inventoryService.deleteInventory(id, user.businessId);
  }
}
