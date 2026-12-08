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

import { ProductsService } from './products.service';

import { AuthGuard, CurrentUser, GetUser, PaginationDto } from '../../common';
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
  findAllProducts(
    @GetUser() user: CurrentUser,
    @Query() paginationDto: PaginationDto,
  ) {
    return this.productsService.findAll(paginationDto, user.businessId);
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
