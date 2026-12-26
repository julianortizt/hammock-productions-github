import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { FinanceService } from './finance.service';
import {
  CreateBudgetDto,
  CreateCommissionDto,
  CreateInvoiceDto,
  CreateTransactionDto,
  RegisterPaymentDto,
} from './finance.dto';

@ApiTags('Finance')
@ApiBearerAuth()
@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('dashboard')
  @RequirePermissions('finance:read')
  dashboard(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.finance.dashboard(user, artistId);
  }

  @Get('budgets')
  @RequirePermissions('finance:read')
  budgets(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.finance.listBudgets(user, artistId);
  }

  @Post('budgets')
  @RequirePermissions('finance:write')
  createBudget(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBudgetDto) {
    return this.finance.createBudget(user, dto);
  }

  @Get('transactions')
  @RequirePermissions('finance:read')
  transactions(
    @CurrentUser() user: AuthenticatedUser,
    @Query('artistId') artistId?: string,
    @Query('type') type?: string,
    @Query('from') from?: string,
  ) {
    return this.finance.listTransactions(user, { artistId, type, from });
  }

  @Post('transactions')
  @RequirePermissions('finance:write')
  createTransaction(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTransactionDto) {
    return this.finance.createTransaction(user, dto);
  }

  @Get('commissions')
  @RequirePermissions('finance:read')
  commissions(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.finance.listCommissions(user, artistId);
  }

  @Post('commissions')
  @RequirePermissions('finance:write')
  createCommission(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCommissionDto) {
    return this.finance.createCommission(user, dto);
  }

  @Post('commissions/:id/approve')
  @RequirePermissions('finance:approve')
  approveCommission(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.finance.approveCommission(user, id);
  }

  @Get('invoices')
  @RequirePermissions('finance:read')
  invoices(@CurrentUser() user: AuthenticatedUser, @Query('status') status?: string) {
    return this.finance.listInvoices(user, status);
  }

  @Post('invoices')
  @RequirePermissions('finance:write')
  createInvoice(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateInvoiceDto) {
    return this.finance.createInvoice(user, dto);
  }

  @Post('payments')
  @RequirePermissions('finance:write')
  registerPayment(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterPaymentDto) {
    return this.finance.registerPayment(user, dto);
  }

  @Get('invoices/:id/pdf')
  @RequirePermissions('finance:read')
  async invoicePdf(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Res() res: Response) {
    const file = await this.finance.getInvoiceFile(user, id);
    return this.finance.streamFile(user, file.id, res);
  }

  @Get('expenses')
  @RequirePermissions('finance:read')
  expenses(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.finance.listTransactions(user, { artistId, type: 'expense' });
  }
}
