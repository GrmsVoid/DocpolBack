import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { UnitsModule } from '../units/units.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [UnitsModule, BillingModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
