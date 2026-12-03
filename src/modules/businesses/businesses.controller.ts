import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PaginationDto } from '../../common';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import {
  ProspectAccessGuard,
  ProspectRequest,
} from '../register/guards/prospect-access.guard';

@Controller('businesses')
@UseGuards(ProspectAccessGuard)
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Post()
  create(@Req() request: ProspectRequest, @Body() dto: CreateBusinessDto) {
    return this.businessesService.create(request.prospect.id, dto);
  }

  @Get()
  findAll(@Req() request: ProspectRequest, @Query() pagination: PaginationDto) {
    return this.businessesService.findAll(request.prospect.id, pagination);
  }

  @Get(':id')
  findOne(@Req() request: ProspectRequest, @Param('id') id: string) {
    return this.businessesService.findOne(request.prospect.id, id);
  }

  @Patch(':id')
  update(
    @Req() request: ProspectRequest,
    @Param('id') id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessesService.update(request.prospect.id, id, dto);
  }

  @Delete(':id')
  remove(@Req() request: ProspectRequest, @Param('id') id: string) {
    return this.businessesService.remove(request.prospect.id, id);
  }
}
