import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';

import { ClientsService } from './clients.service';

import { AuthGuard, CurrentUser, GetUser, PaginationDto } from '../../common';
import { CreateClientDto, UpdateClientDto } from './dto';

@Controller('clients')
@UseGuards(AuthGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post()
  create(
    @GetUser() user: CurrentUser,
    @Body() createClientDto: CreateClientDto,
  ) {
    return this.clientsService.create(createClientDto, user);
  }
  @Get()
  findAll(@GetUser() user: CurrentUser, @Query() paginationDto: PaginationDto) {
    return this.clientsService.findAll(paginationDto, user);
  }

  @Get(':id')
  findOne(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.clientsService.findOne(id, user);
  }

  @Patch(':id')
  update(
    @GetUser() user: CurrentUser,
    @Param('id') id: string,
    @Body() updateClientDto: UpdateClientDto,
  ) {
    return this.clientsService.update(id, updateClientDto, user);
  }

  @Delete(':id')
  remove(@GetUser() user: CurrentUser, @Param('id') id: string) {
    return this.clientsService.remove(id, user);
  }
}
