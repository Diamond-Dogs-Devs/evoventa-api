import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { InventoryService } from './inventory.service';

import { AuthGuard, CurrentUser, GetUser, PaginationDto } from '../../common';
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
  findAllInventories(@Query() paginationDto: PaginationDto) {
    return this.inventoryService.findAllInventories(paginationDto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.inventoryService.findOne(id);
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
  deleteInventory(@Param('id') id: string) {
    return this.inventoryService.deleteInventory(id);
  }
}
