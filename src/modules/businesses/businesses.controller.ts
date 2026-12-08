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
import { AuthService } from '../auth/auth.service';
import { BusinessCreationGuard } from './guards/business-creation.guard';
import type { BusinessCreationRequest } from './guards/business-creation.guard';
import { BusinessesService } from './businesses.service';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import {
  ProspectAccessGuard,
  ProspectRequest,
} from '../register/guards/prospect-access.guard';

@Controller('businesses')
export class BusinessesController {
  constructor(
    private readonly businessesService: BusinessesService,
    private readonly authService: AuthService,
  ) {}

  @Post()
  @UseGuards(BusinessCreationGuard)
  async create(
    @Req() request: BusinessCreationRequest,
    @Body() dto: CreateBusinessDto,
  ) {
    if (!request.registrationUser) {
      return this.businessesService.create(request.prospect.id, dto);
    }

    const { business, user } =
      await this.businessesService.completeRegistration(
        request.registrationUser,
        dto,
      );
    const token = await this.authService.signJWT({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      businessId: business.id,
    });

    return { business, user, token };
  }

  @Get()
  @UseGuards(ProspectAccessGuard)
  findAll(@Req() request: ProspectRequest, @Query() pagination: PaginationDto) {
    return this.businessesService.findAll(request.prospect.id, pagination);
  }

  @Get(':id')
  @UseGuards(ProspectAccessGuard)
  findOne(@Req() request: ProspectRequest, @Param('id') id: string) {
    return this.businessesService.findOne(request.prospect.id, id);
  }

  @Patch(':id')
  @UseGuards(ProspectAccessGuard)
  update(
    @Req() request: ProspectRequest,
    @Param('id') id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessesService.update(request.prospect.id, id, dto);
  }

  @Delete(':id')
  @UseGuards(ProspectAccessGuard)
  remove(@Req() request: ProspectRequest, @Param('id') id: string) {
    return this.businessesService.remove(request.prospect.id, id);
  }
}
