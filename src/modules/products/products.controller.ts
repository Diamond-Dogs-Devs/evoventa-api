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

import { ProductsService } from './products.service';

import {
  AuthGuard,
  GetUser,
  PaginationDto,
  type CurrentUser,
} from '../../common';
import { CreateProductDto, UpdateProductDto } from './dto';

@Controller('products')
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  createProduct(
    @GetUser() user: CurrentUser,
    @Body() createProductDto: CreateProductDto,
  ) {
    return this.productsService.create(createProductDto, user.businessId);
  }

  @Get('brands')
  findBrands(@GetUser() user: CurrentUser, @Query('search') search?: string) {
    return this.productsService.findBrands(user.businessId, search);
  }

  @Get()
  async findAllProducts(
    @GetUser() user: CurrentUser,
    @Query() paginationDto: PaginationDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.productsService.findAll(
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
    return this.productsService.findOne(id, user.businessId);
  }

  @Delete(':id')
  deleteProduct(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.productsService.remove(id, user.businessId);
  }

  @Patch(':id')
  updateProduct(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    return this.productsService.update(id, updateProductDto, user.businessId);
  }
}
