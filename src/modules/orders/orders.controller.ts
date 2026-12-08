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

import { OrdersService } from './orders.service';

import { PaginationDto, GetUser, CurrentUser, AuthGuard } from '../../common';
import { CreateOrderDto, OrderPaginationDto, StatusDto, TypeDto } from './dto';

@Controller('orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  createOrder(
    @Body() createOrderDto: CreateOrderDto,
    @GetUser() user: CurrentUser,
  ) {
    return this.ordersService.create(createOrderDto, user);
  }

  @Get()
  findAll(
    @GetUser() user: CurrentUser,
    @Query()
    orderPaginationDto: OrderPaginationDto,
  ) {
    return this.ordersService.findAll(orderPaginationDto, user);
  }

  @Get('id/:id')
  findOne(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.ordersService.findOne(id, user);
  }

  @Get('status/:status')
  findAllByStatus(
    @GetUser() user: CurrentUser,
    @Param() statusDto: StatusDto,
    @Query() paginationDto: PaginationDto,
  ) {
    return this.ordersService.findAll(
      {
        ...paginationDto,
        status: statusDto.status,
      },
      user,
    );
  }

  @Get('type/:type')
  findAllByType(
    @GetUser() user: CurrentUser,
    @Param() typeDto: TypeDto,
    @Query() paginationDto: PaginationDto,
  ) {
    return this.ordersService.findAll(
      {
        ...paginationDto,
        type: typeDto.type,
      },
      user,
    );
  }

  @Patch('status/:id')
  changeStatus(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() statusDto: StatusDto,
  ) {
    return this.ordersService.changeOrderStatus(
      {
        id,
        status: statusDto.status,
      },
      user,
    );
  }

  @Patch('type/:id')
  changeOrderType(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() typeDto: TypeDto,
  ) {
    return this.ordersService.changeOrderType(
      {
        id,
        type: typeDto.type,
      },
      user,
    );
  }

  @Delete(':id')
  deleteOrder(@Param('id') id: string, @GetUser() user: CurrentUser) {
    const isAdmin = user.role === 'ADMIN';

    return this.ordersService.deleteOrder(id, isAdmin, user);
  }
}
