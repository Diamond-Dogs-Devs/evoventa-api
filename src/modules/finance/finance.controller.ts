import { AuthGuard, CurrentUser, GetUser } from '@/common';
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { FinancialService } from './finance.service';

@Controller('finance')
@UseGuards(AuthGuard)
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  @Get('paid-orders')
  async getPaidOrders(
    @GetUser() user: CurrentUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.financialService.getPaidOrders(user, startDate, endDate);
  }

  @Get('projection/sales')
  async getProjectSales(
    @GetUser() user: CurrentUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('monthsToProject') monthsToProject?: string,
  ) {
    return this.financialService.projectSales(
      user,
      startDate,
      endDate,
      monthsToProject ? Number(monthsToProject) : 1,
    );
  }

  @Get('projection/revenue')
  async getRevenue(
    @GetUser() user: CurrentUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('monthsToProject') monthsToProject?: string,
  ) {
    return this.financialService.projectRevenue(
      user,
      startDate,
      endDate,
      monthsToProject ? Number(monthsToProject) : 1,
    );
  }
}
